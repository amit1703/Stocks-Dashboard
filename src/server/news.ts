import sampleFeed from '@/fixtures/news.json';
import { rankStories } from '@/src/news/rank';
import { defaultFetch, newsRequests, SOURCE_NAMES, type NewsRequest } from '@/src/news/sources';
import type { NewsFeed, NewsItem, NewsSourceId, NewsSourceStatus } from '@/src/news/types';
import { deleteNewsBefore, getNewsState, listNews, saveNews, setNewsState } from '@/src/store/news';
import { findTicker, type TickerRow } from '@/src/store/tickers';
import { listTickers } from '@/src/store/watchlist';
import { ensureTickers, isFixtureMode, liveDeps, type LiveDeps } from './live';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const FRESH = 30 * MINUTE;     // opening the dashboard again within this time fetches nothing, and is the same visit
const SHOWN = 7 * DAY;
const KEPT = 30 * DAY;
const PARALLEL = 4;

export interface NewsDeps {
  live: LiveDeps;
  fetch: Pick<typeof defaultFetch, 'text' | 'json'>;
  finnhubKey?: string;
}
export const newsDeps = (): NewsDeps => ({ live: liveDeps(), fetch: defaultFetch, finnhubKey: process.env.FINNHUB_API_KEY });

/** Stories published before this time are no longer shown, except filings. */
export const recentSince = (now: Date): string => new Date(now.getTime() - SHOWN).toISOString();

/** What is stored, without fetching anything. */
export function readNews(deps?: NewsDeps): NewsFeed {
  if (!deps && isFixtureMode()) return sampleFeed as NewsFeed;
  const { db, now } = (deps ?? newsDeps()).live;
  const watchlist = listTickers(db);
  const newSince = getNewsState<string>(db, 'newSince');
  const recent = recentSince(now());
  const items = listNews(db, watchlist, new Date(now().getTime() - KEPT));
  const rank = (list: typeof items) => rankStories(list, watchlist, newSince, now());
  return {
    updatedAt: getNewsState<string>(db, 'updatedAt'), newSince,
    stories: rank(items.filter((item) => item.publishedAt >= recent)),
    filings: rank(items.filter((item) => item.kind === 'filing' && item.publishedAt < recent))
      .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)),
    sources: getNewsState<NewsSourceStatus[]>(db, 'sources') ?? [],
  };
}

/** A visit starts when the dashboard is opened after a break. What arrived since the visit before is new. */
function recordVisit({ db, now }: LiveDeps): void {
  const last = getNewsState<string>(db, 'lastVisit');
  if (last && now().getTime() - Date.parse(last) > FRESH) setNewsState(db, 'newSince', last);
  setNewsState(db, 'lastVisit', now().toISOString());
}

export async function runAll(requests: NewsRequest[]): Promise<{ items: NewsItem[]; failed: Map<NewsSourceId, number> }> {
  const items: NewsItem[] = [];
  const failed = new Map<NewsSourceId, number>();
  const waiting = [...requests];
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      try {
        items.push(...await next.load());
      } catch (error) {
        failed.set(next.source, (failed.get(next.source) ?? 0) + 1);
        console.warn(`News from ${SOURCE_NAMES[next.source]} could not be loaded:`, error);
      }
    }
  }));
  return { items, failed };
}

async function refresh({ live, fetch, finnhubKey }: NewsDeps): Promise<void> {
  const { db, now } = live;
  const watchlist = listTickers(db);
  // Without the SEC's list there are no company numbers and names, but the news of the market still loads.
  if (watchlist.length > 0) await ensureTickers(live).catch((error) => console.warn('No ticker list for the news:', error));
  const companies = watchlist.map((ticker) => findTicker(db, ticker)).filter((row): row is TickerRow => row !== null);
  const requests = newsRequests(companies, { ...fetch, secJson: live.fetchSecJson }, { hasSecContact: live.hasSecContact, finnhubKey, now: now() });
  const { items, failed } = await runAll(requests);

  const oldest = new Date(now().getTime() - KEPT);
  const latest = now().getTime() + DAY; // a wrong date in a feed would otherwise stay on top
  saveNews(db, items.filter((i) => i.publishedAt >= oldest.toISOString() && Date.parse(i.publishedAt) <= latest), now());
  deleteNewsBefore(db, oldest);

  const total = (source: NewsSourceId) => requests.filter((request) => request.source === source).length;
  const sources = [...new Set(requests.map((request) => request.source))].map((source): NewsSourceStatus => {
    const failures = failed.get(source) ?? 0;
    const note = failures === 0 ? undefined : failures === total(source) ? 'Could not be reached.' : 'Some of it could not be loaded.';
    return { source, name: SOURCE_NAMES[source], ok: failures === 0, ...(note && { note }) };
  });
  if (!live.hasSecContact) sources.unshift({ source: 'sec', name: SOURCE_NAMES.sec, ok: false, note: 'Add SEC_CONTACT to .env.local to see filings.' });
  else if (companies.length < watchlist.length) sources.unshift({ source: 'sec', name: SOURCE_NAMES.sec, ok: false, note: 'Some companies in the watchlist are not in the SEC list.' });
  setNewsState(db, 'sources', sources);
  if (failed.size === 0 || items.length > 0) {
    setNewsState(db, 'updatedAt', now().toISOString());
    setNewsState(db, 'watchlist', watchlist);
  }
}

const running = new WeakMap<object, Promise<void>>();

/** Called when the dashboard opens, and with force by the Refresh button. */
export async function updateNews(options: { force?: boolean } = {}, given?: NewsDeps): Promise<NewsFeed> {
  if (!given && isFixtureMode()) return sampleFeed as NewsFeed;
  const deps = given ?? newsDeps();
  const { db, now } = deps.live;
  if (!options.force) recordVisit(deps.live);
  const updatedAt = getNewsState<string>(db, 'updatedAt');
  const fetched = new Set(getNewsState<string[]>(db, 'watchlist') ?? []);
  const fresh = updatedAt !== null && now().getTime() - Date.parse(updatedAt) <= FRESH
    && listTickers(db).every((ticker) => fetched.has(ticker)); // a newly starred company has no news yet
  if (options.force || !fresh) {
    const task = running.get(db) ?? refresh(deps).finally(() => running.delete(db));
    running.set(db, task);
    await task;
  }
  return readNews(deps);
}
