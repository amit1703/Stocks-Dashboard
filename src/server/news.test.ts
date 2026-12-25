// @vitest-environment node
import { openDb } from '@/src/store/db';
import { putCached } from '@/src/store/cache';
import { listNews, saveNews } from '@/src/store/news';
import { replaceTickers } from '@/src/store/tickers';
import { addTicker, removeTicker } from '@/src/store/watchlist';
import type { LiveDeps } from './live';
import { readNews, updateNews, type NewsDeps } from './news';

const MINUTE = 60_000;
beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); }); // failures are part of these tests
const rss = (title: string, link: string, at: string) =>
  `<rss><channel><item><title>${title}</title><link>${link}</link><pubDate>${at}</pubDate></item></channel></rss>`;

function setup(over: { finnhubKey?: string; hasSecContact?: boolean } = {}) {
  let time = Date.parse('2026-12-24T14:00:00Z');
  const db = openDb(':memory:');
  const now = () => new Date(time);
  replaceTickers(db, [{ ticker: 'NVDA', cik: '0001045810', name: 'NVIDIA CORP' }, { ticker: 'NBIS', cik: '0001513845', name: 'Nebius Group N.V.' }]);
  putCached(db, 'sec-tickers', 'all', 2, now());
  addTicker(db, 'NVDA');
  const at = () => now().toUTCString();
  const text = vi.fn(async (url: string) => {
    if (url.includes('s=NVDA')) return rss('Nvidia signs a deal', 'https://a.com/deal', at());
    if (url.includes('s=NBIS')) return rss('Nebius builds a site', 'https://a.com/site', at());
    if (url.includes('GSPC')) return rss('Fed cuts rates', 'https://a.com/fed', at());
    if (url.includes('trumpstruth')) return rss('Merry Christmas from President Trump', 'https://t.org/1', at());
    if (url.includes('dowjones')) throw new Error('down');
    return '<rss><channel></channel></rss>';
  });
  const json = vi.fn(async (): Promise<unknown> => [
    { datetime: time / 1000, headline: 'Nvidia hires', source: 'Reuters', summary: '', url: 'https://finnhub.io/api/news?id=1' },
    { datetime: time / 1000, headline: 'Nvidia buys', source: 'Reuters', summary: '', url: 'https://finnhub.io/api/news?id=2' }]);
  const fetchSecJson = vi.fn(async () => ({ filings: { recent: { accessionNumber: ['1-1'], acceptanceDateTime: [now().toISOString()], form: ['8-K'], items: ['2.02'], primaryDocument: ['a.htm'] } } }));
  const live = { db, now, fetchSecJson, hasSecContact: over.hasSecContact ?? true } as unknown as LiveDeps;
  const deps: NewsDeps = { live, fetch: { text, json }, finnhubKey: over.finnhubKey };
  return { deps, db, text, json, wait: (ms: number) => { time += ms; } };
}
const titles = (feed: { stories: { title: string }[] }) => feed.stories.map((s) => s.title).sort();

test('collects from every source, and one that fails does not stop the others', async () => {
  const { deps } = setup();
  const feed = await updateNews({}, deps);
  expect(titles(feed)).toEqual(['Fed cuts rates', 'NVIDIA: Quarterly results (8-K)', 'Nvidia signs a deal']);
  expect(feed.sources.find((s) => s.source === 'marketwatch')).toMatchObject({ ok: false, note: 'Could not be reached.' });
  expect(feed.sources.find((s) => s.source === 'yahoo')).toMatchObject({ ok: true });
  expect(feed.newSince).toBeNull();
});

test('fetches again only after 30 minutes, on request, or when a company was starred', async () => {
  const { deps, db, text, wait } = setup();
  await Promise.all([updateNews({}, deps), updateNews({}, deps)]);
  const once = text.mock.calls.length;
  await updateNews({}, deps);
  expect(text).toHaveBeenCalledTimes(once);
  await updateNews({ force: true }, deps);
  expect(text).toHaveBeenCalledTimes(once * 2);
  addTicker(db, 'NBIS');
  expect(titles(await updateNews({}, deps))).toContain('Nebius builds a site');
  const before = text.mock.calls.length;
  wait(31 * MINUTE);
  await updateNews({}, deps);
  expect(text.mock.calls.length).toBeGreaterThan(before);
});

test('news of a company leaves with its star, and news of the market stays', async () => {
  const { deps, db } = setup();
  await updateNews({}, deps);
  removeTicker(db, 'NVDA');
  expect(titles(readNews(deps))).toEqual(['Fed cuts rates']);
});

test('marks what arrived since the previous visit, also after a refresh', async () => {
  const { deps, text, wait } = setup();
  await updateNews({}, deps);
  wait(8 * 60 * MINUTE);
  text.mockImplementation(async (url) => (url.includes('s=NVDA')
    ? rss('Nvidia opens a plant', 'https://a.com/plant', deps.live.now().toUTCString()) : '<rss><channel></channel></rss>'));
  const isNew = (feed: Awaited<ReturnType<typeof updateNews>>) => feed.stories.filter((s) => s.isNew && s.kind === 'article').map((s) => s.title);
  expect(isNew(await updateNews({}, deps))).toEqual(['Nvidia opens a plant']);
  expect(isNew(await updateNews({ force: true }, deps))).toEqual(['Nvidia opens a plant']);
});

test('when everything fails the stored news stays, with its old time', async () => {
  const { deps, text, wait } = setup({ hasSecContact: false });
  const first = await updateNews({}, deps);
  expect(first.sources[0]).toMatchObject({ source: 'sec', ok: false, note: expect.stringContaining('SEC_CONTACT') });
  wait(60 * MINUTE);
  text.mockRejectedValue(new Error('offline'));
  const later = await updateNews({}, deps);
  expect(titles(later)).toEqual(titles(first));
  expect(later.updatedAt).toBe(first.updatedAt);
  expect(later.sources.every((s) => !s.ok)).toBe(true);
});

test('a stored filing takes the new wording of its title, and an article keeps its own', () => {
  const db = openDb(':memory:');
  const at = new Date('2026-12-24T10:00:00Z');
  const item = (kind: 'filing' | 'article', title: string) => ({
    id: kind, source: 'sec' as const, kind, publisher: 'p', title, summary: '', url: 'https://a.com', publishedAt: at.toISOString(),
    topics: [], general: true, tickers: [],
  });
  saveNews(db, [item('filing', 'NVIDIA CORP: Quarterly report (10-Q)'), item('article', 'As published')], at);
  saveNews(db, [item('filing', 'NVIDIA: Quarterly report (10-Q)'), item('article', 'Reworded')], at);
  expect(listNews(db, [], at).map(({ title }) => title)).toEqual(['NVIDIA: Quarterly report (10-Q)', 'As published']);
});

test('older filings are listed apart, for 30 days', async () => {
  const { deps, wait } = setup();
  await updateNews({}, deps);
  wait(8 * 24 * 60 * MINUTE);
  const feed = readNews(deps);
  expect(feed.stories).toEqual([]);
  expect(feed.filings.map((s) => s.title)).toEqual(['NVIDIA: Quarterly results (8-K)']);
});

test('of the posts by Trump, only those that can move the market are kept', async () => {
  const { deps, text } = setup();
  text.mockImplementation(async (url) => (url.includes('trumpstruth')
    ? rss('Tariffs on chips start Monday', 'https://t.org/2', deps.live.now().toUTCString()) : '<rss><channel></channel></rss>'));
  expect(titles(await updateNews({}, deps))).toContain('Tariffs on chips start Monday');
});

test('with a key, Finnhub articles are added and kept apart', async () => {
  const { deps } = setup({ finnhubKey: 'k' });
  expect(titles(await updateNews({}, deps))).toEqual(expect.arrayContaining(['Nvidia buys', 'Nvidia hires']));
});
