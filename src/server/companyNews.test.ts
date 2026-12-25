// @vitest-environment node
import type { Prompt } from '@/src/news/gemini';
import { putCached } from '@/src/store/cache';
import { openDb } from '@/src/store/db';
import { replaceTickers } from '@/src/store/tickers';
import { getCompanyNews } from './companyNews';
import type { LiveDeps } from './live';
import { readNews } from './news';
import type { NewsAiDeps } from './newsAi';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });

function setup({ finnhubKey }: { finnhubKey?: string } = {}) {
  let time = Date.parse('2026-12-24T14:00:00Z');
  const now = () => new Date(time);
  const db = openDb(':memory:');
  replaceTickers(db, [{ ticker: 'NBIS', cik: '0001513845', name: 'Nebius Group N.V.' }]);
  putCached(db, 'sec-tickers', 'all', 1, now());
  let articles: [title: string, daysAgo: number][] = [];
  const text = vi.fn(async () => `<rss><channel>${articles.map(([title, days]) =>
    `<item><title>${title}</title><link>https://a.com/${title.replaceAll(' ', '-')}</link><pubDate>${new Date(time - days * DAY).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`);
  const json = vi.fn(async (): Promise<unknown> => [{ datetime: time / 1000, headline: 'Nebius from Finnhub', source: 'Reuters', summary: '', url: 'https://finnhub.io/api/news?id=1' }]);
  const live = { db, now, hasSecContact: false } as unknown as LiveDeps;
  const generate = vi.fn(async ({ input }: Prompt): Promise<unknown> => ({
    items: (input as { items: { number: number; title: string }[] }).items.map(({ number, title }) => ({ number, title: `עברית ${title}`, description: '' })),
  }));
  const deps = { news: { live, fetch: { text, json }, finnhubKey }, generate } satisfies NewsAiDeps;
  return { deps, db, text, generate, publish: (...list: typeof articles) => { articles = list; }, wait: (ms: number) => { time += ms; } };
}
const titles = (news: Awaited<ReturnType<typeof getCompanyNews>>) => news.stories.map((story) => story.title);

test('gives the news of a company that is not in the watchlist, newest first, five at most', async () => {
  const { deps, publish } = setup();
  publish(['Nebius opens Paris site', 3], ['Nebius hires new chief', 1], ['Nebius wins cloud order', 2], ['Nebius raises guidance sharply', 0], ['Nebius signs power contract', 4], ['Nebius older partnership', 6]);
  const news = await getCompanyNews('NBIS', 'en', {}, deps);
  expect(titles(news)).toEqual(['Nebius raises guidance sharply', 'Nebius hires new chief', 'Nebius wins cloud order', 'Nebius opens Paris site', 'Nebius signs power contract']);
  expect(readNews(deps.news).stories).toEqual([]); // the news screen stays as it was
});

test('articles that only mention the company, or are older, appear when there are few others', async () => {
  const { deps, publish } = setup();
  publish(['Nebius hires new chief', 1], ['Cloud shares climb', 0], ['Nebius older partnership', 20]);
  expect(titles(await getCompanyNews('NBIS', 'en', {}, deps))).toEqual(['Cloud shares climb', 'Nebius hires new chief', 'Nebius older partnership']);
});

test('asks the sources again only after 30 minutes, and keeps what is stored when they fail', async () => {
  const { deps, publish, text, wait } = setup();
  publish(['Nebius hires new chief', 1]);
  await Promise.all([getCompanyNews('NBIS', 'en', {}, deps), getCompanyNews('NBIS', 'he', {}, deps)]);
  expect(text).toHaveBeenCalledTimes(1);
  wait(31 * MINUTE);
  text.mockRejectedValue(new Error('offline'));
  expect(titles(await getCompanyNews('NBIS', 'en', {}, deps))).toEqual(['Nebius hires new chief']);
  expect(text).toHaveBeenCalledTimes(2);
});

test('fails when no source answers and nothing is stored', async () => {
  const { deps, text } = setup();
  text.mockRejectedValue(new Error('offline'));
  await expect(getCompanyNews('NBIS', 'en', {}, deps)).rejects.toThrow('No news source answered');
});

test('translates only when asked, once, and never sends an article of Finnhub', async () => {
  const { deps, publish, generate } = setup({ finnhubKey: 'k' });
  publish(['Nebius hires new chief', 1]);
  expect((await getCompanyNews('NBIS', 'he', {}, deps)).translations).toEqual({});
  expect(generate).not.toHaveBeenCalled();
  const news = await getCompanyNews('NBIS', 'he', { translate: true }, deps);
  expect(Object.values(news.translations).map((t) => t.title)).toEqual(['עברית Nebius hires new chief']);
  expect(titles(news)).toContain('Nebius from Finnhub');
  await getCompanyNews('NBIS', 'he', { translate: true }, deps);
  expect(generate).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(generate.mock.calls)).not.toContain('Finnhub');
});

test('a failed translation leaves the headlines as published, and is not repeated at once', async () => {
  const { deps, publish, generate } = setup();
  publish(['Nebius hires new chief', 1]);
  generate.mockRejectedValue(new Error('down'));
  await getCompanyNews('NBIS', 'he', { translate: true }, deps);
  const news = await getCompanyNews('NBIS', 'he', { translate: true }, deps);
  expect(titles(news)).toEqual(['Nebius hires new chief']);
  expect(news.translations).toEqual({});
  expect(generate).toHaveBeenCalledTimes(1);
});

test('says which headlines stay in English, and why others still wait', async () => {
  const { deps, publish, generate } = setup({ finnhubKey: 'k' });
  publish(['Nebius hires new chief', 1]);
  generate.mockResolvedValue({ items: [] });
  const kept = await getCompanyNews('NBIS', 'he', { translate: true }, deps);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(kept.english).toHaveLength(2); // the one of Finnhub, and the one the model twice left out
  const other = setup();
  other.publish(['Nebius hires new chief', 1]);
  other.generate.mockRejectedValue(new Error('offline'));
  expect(await getCompanyNews('NBIS', 'he', { translate: true }, other.deps)).toMatchObject({ translations: {}, failed: 'Gemini gave no usable answer.' });
});
