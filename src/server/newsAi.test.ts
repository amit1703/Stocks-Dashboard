// @vitest-environment node
import { LIMIT_REACHED } from '@/src/ai/spending';
import { GeminiError, SpendingLimitError, type Prompt } from '@/src/news/gemini';
import type { NewsItem } from '@/src/news/types';
import { openDb } from '@/src/store/db';
import { deleteNewsBefore, listTranslations, saveNews, setNewsState } from '@/src/store/news';
import { addTicker } from '@/src/store/watchlist';
import type { LiveDeps } from './live';
import { readNews } from './news';
import { changeLimit } from './spending';
import { prepareHebrew, readNewsAi, updateNewsAi as updatePart, type NewsAiDeps } from './newsAi';

/** Like the page: both parts at once. */
const updateNewsAi = async (lang: 'en' | 'he', deps: NewsAiDeps) => (await Promise.all([updatePart(lang, 'summary', deps), updatePart(lang, 'headlines', deps)]))[1];

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });

const item = (id: string, over: Partial<NewsItem> = {}): NewsItem => ({
  id, source: 'yahoo', kind: 'article', publisher: 'a.com', title: `Headline ${id}`, summary: '', url: `https://a.com/${id}`,
  publishedAt: '2026-12-24T10:00:00.000Z', topics: [], general: true, tickers: [], ...over,
});
const DEAL = item('deal', { title: 'Nvidia signs $1,200 million deal', summary: 'Shares rose 3%.', general: false, topics: ['ai'], tickers: [{ ticker: 'NVDA', named: true }] });
const FED = item('fed', { title: 'Fed cuts rates by 0.25 points', topics: ['macro'] });

interface Input { stories?: { number: number; title: string }[]; items?: { number: number; title: string }[]; categories?: { id: string; stories: number[] }[] }

function setup(items: NewsItem[] = [DEAL, FED]) {
  let time = Date.parse('2026-12-24T14:00:00Z');
  const db = openDb(':memory:');
  const now = () => new Date(time);
  addTicker(db, 'NVDA');
  const add = (...more: NewsItem[]) => saveNews(db, more, now());
  add(...items);
  // Answers like the model: one point per story of a category, and a Hebrew title for every item.
  const answer = async ({ input, system }: Prompt): Promise<unknown> => {
    const { stories, items: titles, categories } = input as Input;
    if (titles) return { items: titles.map(({ number, title }) => ({ number, title: `עברית ${title}`, description: 'תיאור' })) };
    return Object.fromEntries(categories!.map(({ id, stories: numbers }) => [id, numbers.map((n) => ({ text: `${system.includes('in Hebrew') ? 'עברית ' : ''}${stories![n - 1].title}`, stories: [n] }))]));
  };
  const generate = vi.fn(answer);
  const deps = { news: { live: { db, now } as unknown as LiveDeps, fetch: { text: vi.fn(), json: vi.fn() } }, generate } satisfies NewsAiDeps;
  return { db, deps, generate, add, wait: (minutes: number) => { time += minutes * 60_000; } };
}
const texts = (ai: Awaited<ReturnType<typeof updateNewsAi>>, id: 'all' | 'stocks' | 'macro' | 'ai') => ai.summary?.categories[id]?.map((p) => p.text).sort();

test('without a key nothing is sent, and a note says what to add', async () => {
  const { deps } = setup();
  expect(await updateNewsAi('he', { ...deps, generate: null })).toMatchObject({ enabled: false, summary: null, more: false, note: expect.stringContaining('GEMINI_API_KEY') });
});

test('each category gets its own summary, and each point links to its story', async () => {
  const { deps } = setup();
  const ai = await updateNewsAi('en', deps);
  expect(texts(ai, 'all')).toEqual([FED.title, DEAL.title]);
  expect(texts(ai, 'stocks')).toEqual([DEAL.title]);
  expect(texts(ai, 'macro')).toEqual([FED.title]);
  expect(ai.summary!.categories.ai![0].links).toEqual([{ publisher: 'a.com', title: DEAL.title, url: DEAL.url, publishedAt: DEAL.publishedAt }]);
  expect(ai).toMatchObject({ translations: {}, more: false });
});

test('the same news is never paid for twice, and new news is', async () => {
  const { deps, generate, add } = setup();
  await Promise.all([updateNewsAi('he', deps), updateNewsAi('he', deps)]);
  expect(generate).toHaveBeenCalledTimes(2); // one summary, one batch of translations
  expect(readNewsAi('he', deps)).toMatchObject({ more: false, translations: { deal: { title: `עברית ${DEAL.title}`, summary: 'תיאור' }, fed: { summary: '' } } });
  await updateNewsAi('he', deps);
  expect(generate).toHaveBeenCalledTimes(2);
  add(item('new'));
  await updateNewsAi('he', deps);
  expect(generate).toHaveBeenCalledTimes(4);
  expect((generate.mock.calls.at(-1)![0].input as Input).items).toHaveLength(1);
});

test('drops a point with an unknown story, a story of another category, or a figure no story has', async () => {
  const { deps, generate } = setup();
  generate.mockImplementation(async ({ input }) => {
    const { stories } = input as Input;
    const deal = stories!.find((s) => s.title === DEAL.title)!.number;
    const fed = stories!.find((s) => s.title === FED.title)!.number;
    return {
      all: [{ text: 'Nvidia: 1200 million, up 3%', stories: [deal, 99] }, { text: 'Nvidia: 5 billion', stories: [deal] }, { text: 'Unknown', stories: [99] }, { text: 'None', stories: [] }],
      macro: [{ text: 'Nvidia', stories: [deal] }, { text: 'Rates fell on December 24', stories: [fed, deal] }], stocks: [], other: [],
    };
  });
  const ai = await updateNewsAi('en', deps);
  expect(texts(ai, 'all')).toEqual(['Nvidia: 1200 million, up 3%']);
  expect(ai.summary!.categories.macro).toEqual([{ text: 'Rates fell on December 24', links: [expect.objectContaining({ url: FED.url })] }]);
  expect(ai.summary!.categories.stocks).toBeUndefined();
});

test('articles from Finnhub are not sent', async () => {
  const { deps, generate } = setup([DEAL, item('private', { source: 'finnhub', title: 'From Finnhub' })]);
  await updateNewsAi('he', deps);
  expect(JSON.stringify(generate.mock.calls)).not.toContain('From Finnhub');
  expect(readNewsAi('he', deps).more).toBe(false);
});

test('a failure keeps what is stored, says why, and is tried again only after 10 minutes', async () => {
  const { deps, generate, add, wait } = setup();
  const first = await updateNewsAi('en', deps);
  add(item('new'));
  generate.mockRejectedValueOnce(new GeminiError('The Gemini limit is used up for now. Try again later.'));
  const failed = await updateNewsAi('en', deps);
  expect(failed).toMatchObject({ summary: first.summary, more: false, failed: { summary: expect.stringContaining('limit') } });
  await updateNewsAi('en', deps);
  expect(generate).toHaveBeenCalledTimes(2);
  wait(11);
  const later = await updateNewsAi('en', deps);
  expect(later.failed).toBeUndefined();
  expect(texts(later, 'all')).toContain('Headline new');
});

test('an answer of another shape counts as a failure', async () => {
  const { deps, generate } = setup();
  generate.mockResolvedValue({ all: 'text' });
  expect(await updateNewsAi('he', deps)).toMatchObject({ summary: null, translations: {}, failed: { summary: 'Gemini gave no usable answer.', headlines: 'Gemini gave no usable answer.' } });
});

const many = () => Array.from({ length: 50 }, (_, i) => item(`n${i}`, { title: `Topic${i} word${i} thing${i}` }));

test('the top headlines are translated first, and ones the model leaves out do not cause endless requests', async () => {
  const { deps, generate } = setup(many());
  const top = readNews(deps.news).stories.slice(0, 10).map((s) => s.id).sort();
  const first = await updatePart('he', 'headlines', deps);
  expect(Object.keys(first.translations).sort()).toEqual(top);
  expect(first.more).toBe(true);
  expect(Object.keys((await updatePart('he', 'headlines', deps)).translations)).toHaveLength(40);
  generate.mockResolvedValue({ items: [] });
  expect((await updatePart('he', 'headlines', deps)).more).toBe(true);
  const last = await updatePart('he', 'headlines', deps);
  expect(last.more).toBe(false);
  expect(last.english).toHaveLength(10); // asked for twice, so they stay as published
});

test('headlines do not wait for a slow summary', async () => {
  const { deps, generate } = setup();
  const answer = generate.getMockImplementation()!;
  generate.mockImplementation((prompt) => ((prompt.input as Input).items ? answer(prompt) : new Promise(() => {})));
  void updatePart('he', 'summary', deps);
  expect(Object.keys((await updatePart('he', 'headlines', deps)).translations)).toHaveLength(2);
});

test('new headlines are translated ahead only once Hebrew has been used', async () => {
  const { deps, generate, add } = setup();
  await prepareHebrew(deps);
  expect(generate).not.toHaveBeenCalled();
  await updatePart('he', 'headlines', deps);
  add(...many());
  await prepareHebrew(deps);
  expect(readNewsAi('he', deps).more).toBe(false);
  expect(generate).toHaveBeenCalledTimes(4); // 2 headlines, then 10, 30 and 10
});

test('a translation goes when its article is deleted', async () => {
  const { db, deps } = setup();
  await updateNewsAi('he', deps);
  deleteNewsBefore(db, new Date('2026-12-25'));
  expect(listTranslations(db, 'he')).toEqual([]);
});

/** Answers in English also when it is asked for Hebrew, as a small model sometimes does. */
const inEnglish = async ({ input }: Prompt): Promise<unknown> => {
  const { stories, items, categories } = input as Input;
  if (items) return { items: items.map(({ number, title }) => ({ number, title, description: '' })) };
  return Object.fromEntries(categories!.map(({ id, stories: numbers }) => [id, numbers.map((n) => ({ text: stories![n - 1].title, stories: [n] }))]));
};

test('a Hebrew summary that came in English is asked for once more', async () => {
  const { deps, generate } = setup();
  generate.mockImplementationOnce(inEnglish);
  const ai = await updatePart('he', 'summary', deps);
  expect(texts(ai, 'macro')).toEqual([`עברית ${FED.title}`]);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(generate.mock.calls[1][0].system).toContain('An earlier answer was in English');
});

test('English is never stored as Hebrew, and the reason is given', async () => {
  const { deps, generate } = setup(many());
  generate.mockImplementation(inEnglish);
  const reason = 'Gemini answered in English instead of Hebrew.';
  expect(await updateNewsAi('he', deps)).toMatchObject({ summary: null, translations: {}, more: false, failed: { summary: reason, headlines: reason } });
  expect(generate).toHaveBeenCalledTimes(4);
});

test('an English summary stored as Hebrew before this was checked is not shown', async () => {
  const { db, deps } = setup();
  setNewsState(db, 'summary:he', { key: 'old', madeAt: '2026-12-24T12:00:00.000Z', categories: { all: [{ text: 'English', links: [] }] } });
  expect(readNewsAi('he', deps).summary).toBeNull();
  expect(texts(await updatePart('he', 'summary', deps), 'macro')).toEqual([`עברית ${FED.title}`]);
});

test('a summary that failed does not hold up the headlines, and pressing again does not wait', async () => {
  const { deps, generate } = setup();
  generate.mockRejectedValueOnce(new GeminiError('Gemini could not be reached.'));
  expect((await updatePart('he', 'summary', deps)).failed).toEqual({ summary: 'Gemini could not be reached.' });
  expect(Object.keys((await updatePart('he', 'headlines', deps)).translations)).toHaveLength(2);
  expect((await updatePart('he', 'summary', deps)).summary).toBeNull();
  const again = await updatePart('he', 'summary', deps, { retry: true });
  expect(again.summary).not.toBeNull();
  expect(again.failed).toBeUndefined();
});

test('one headline that the model leaves in English does not hold up the others', async () => {
  const { deps, generate } = setup(many());
  const answer = generate.getMockImplementation()!;
  const stubborn = readNews(deps.news).stories[0];
  generate.mockImplementation(async (prompt) => {
    const { items } = await answer(prompt) as { items: { number: number; title: string }[] };
    return { items: items.map((one) => (one.title.endsWith(stubborn.title) ? { ...one, title: stubborn.title } : one)) };
  });
  let ai = await updatePart('he', 'headlines', deps);
  for (let i = 0; i < 9 && ai.more; i++) ai = await updatePart('he', 'headlines', deps);
  expect(Object.keys(ai.translations)).toHaveLength(49);
  expect(ai).toMatchObject({ more: false, english: [stubborn.id] });
});

test('headlines far down are translated only when they are on the screen, and those of Finnhub are said to stay in English', async () => {
  const far = Array.from({ length: 100 }, (_, i) => item(`n${i}`, { title: `Topic${i} word${i} thing${i}` }));
  const { deps, generate } = setup([...far, item('private', { source: 'finnhub', title: 'From Finnhub' })]);
  let ai = await updatePart('he', 'headlines', deps);
  while (ai.more) ai = await updatePart('he', 'headlines', deps);
  expect(Object.keys(ai.translations).length).toBeLessThanOrEqual(60);
  expect(ai.english).toEqual(['private']);
  const ids = far.map(({ id }) => id).filter((id) => !ai.translations[id]).slice(0, 5);
  const calls = generate.mock.calls.length;
  const shown = await updatePart('he', 'headlines', deps, { ids: [...ids, 'private', 'unknown'] });
  ids.forEach((id) => expect(shown.translations[id]).toBeDefined());
  expect(generate).toHaveBeenCalledTimes(calls + 1);
  expect((generate.mock.calls.at(-1)![0].input as Input).items).toHaveLength(5);
});

test('at the spending limit the page says so, and a higher limit ends the wait at once', async () => {
  const { deps, generate } = setup();
  const answer = generate.getMockImplementation()!;
  generate.mockRejectedValue(new SpendingLimitError());
  expect((await updateNewsAi('he', deps)).failed).toEqual({ summary: LIMIT_REACHED, headlines: LIMIT_REACHED });
  await updateNewsAi('he', deps);
  expect(generate).toHaveBeenCalledTimes(2);
  generate.mockImplementation(answer);
  changeLimit(30, deps.news.live);
  expect(readNewsAi('he', deps)).toMatchObject({ more: true });
  expect(readNewsAi('he', deps).failed).toBeUndefined();
  const after = await updateNewsAi('he', deps);
  expect(after).toMatchObject({ more: false, translations: { deal: { title: `עברית ${DEAL.title}` } } });
  expect(after.failed).toBeUndefined();
});
