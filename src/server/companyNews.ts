import samples from '@/fixtures/news-ai.json';
import type { Lang } from '@/src/i18n/lang';
import { rankStories } from '@/src/news/rank';
import { companyRequests } from '@/src/news/sources';
import type { CompanyNews, NewsStory, StoredNewsItem } from '@/src/news/types';
import { getNewsState, listNews, listTranslations, saveNews, setNewsState } from '@/src/store/news';
import { findTicker } from '@/src/store/tickers';
import { once } from './cached';
import { ensureTickers, isFixtureMode } from './live';
import { readNews, recentSince, runAll, type NewsDeps } from './news';
import { aiDeps, headlinesFailure, isGivenUp, translateMissing, type NewsAiDeps } from './newsAi';

const FRESH = 30 * 60 * 1000;
const KEPT = 30 * 24 * 60 * 60 * 1000;
const SHOWN = 5;
const ENOUGH = 3;

const newestFirst = (stories: NewsStory[]) => [...stories].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

/** Fetches the news of one company, starred or not, unless that was done in the last 30 minutes. */
async function refresh(ticker: string, { live, fetch, finnhubKey }: NewsDeps): Promise<void> {
  const { db, now } = live;
  const key = `company:${ticker}`;
  const updatedAt = getNewsState<string>(db, key);
  if (updatedAt && now().getTime() - Date.parse(updatedAt) <= FRESH) return;
  await ensureTickers(live);
  const row = findTicker(db, ticker);
  if (!row) return;
  const requests = companyRequests(row, [row], { ...fetch, secJson: live.fetchSecJson }, { hasSecContact: live.hasSecContact, finnhubKey, now: now() });
  const { items, failed } = await runAll(requests);
  if (failed.size > 0 && items.length === 0) {
    if (updatedAt) return; // what is stored still shows
    throw new Error(`No news source answered for ${ticker}`);
  }
  const oldest = new Date(now().getTime() - KEPT).toISOString();
  saveNews(db, items.filter((item) => item.publishedAt >= oldest && Date.parse(item.publishedAt) <= now().getTime() + FRESH), now());
  setNewsState(db, key, now().toISOString());
}

/** Up to five stories: those that name the company, and only when there are few, those that mention it or are older. */
function pick(ticker: string, { live: { db, now } }: NewsDeps): { stories: NewsStory[]; items: StoredNewsItem[] } {
  const items = listNews(db, [ticker], new Date(now().getTime() - KEPT)).filter((item) => item.tickers.some((t) => t.ticker === ticker));
  const recent = items.filter((item) => item.publishedAt >= recentSince(now()));
  const named = recent.filter((item) => item.kind === 'filing' || item.tickers.some((t) => t.ticker === ticker && t.named));
  for (const list of [named, recent, items]) {
    const stories = rankStories(list, [ticker], null, now());
    if (stories.length >= ENOUGH || list === items) return { stories: newestFirst(stories.slice(0, SHOWN)), items };
  }
  return { stories: [], items };
}

/** The latest headlines of a company. With `translate`, the ones without Hebrew are translated first. */
export async function getCompanyNews(ticker: string, lang: Lang, options: { translate?: boolean } = {}, given?: NewsAiDeps): Promise<CompanyNews> {
  if (!given && isFixtureMode()) {
    const { stories, filings } = readNews();
    const about = [...stories, ...filings].filter((story) => story.tickers.includes(ticker));
    return { stories: newestFirst(about).slice(0, SHOWN), translations: lang === 'he' ? samples.he.translations : {} };
  }
  const deps = given ?? aiDeps();
  const { news } = deps;
  await once(news.live.db, `news/${ticker}`, () => refresh(ticker, news));
  const { stories, items } = pick(ticker, news);
  if (lang === 'en') return { stories, translations: {} };
  // Finnhub's terms do not allow passing its articles on, and filings have a translation of their own.
  const allowed = new Set(items.filter((item) => item.source !== 'finnhub' && item.kind !== 'filing').map((item) => item.id));
  if (options.translate) await translateMissing(stories.filter((story) => allowed.has(story.id)), deps);
  const { db } = news.live;
  const shown = new Set(stories.map(({ id }) => id));
  const translations = Object.fromEntries(listTranslations(db, 'he').filter(({ id }) => shown.has(id)).map(({ id, title, summary }) => [id, { title, summary }]));
  const missing = stories.filter(({ id, kind }) => kind !== 'filing' && !translations[id]).map(({ id }) => id);
  const english = missing.filter((id) => !deps.generate || !allowed.has(id) || isGivenUp(db, id));
  const failed = missing.length > english.length ? headlinesFailure(news) : undefined;
  return { stories, translations, ...(english.length > 0 && { english }), ...(failed && { failed }) };
}
