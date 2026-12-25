// @vitest-environment node
import { LIMIT_REACHED, SHEKELS_PER_DOLLAR } from '@/src/ai/spending';
import { geminiClient, SpendingLimitError, type Prompt } from '@/src/news/gemini';
import { openDb } from '@/src/store/db';
import { changeLimit, meterOf, readSpending } from './spending';

const MODEL = 'gemini-3.5-flash-lite'; // $0.30 for a million tokens in, $2.50 out
const prompt = (over: Partial<Prompt> = {}): Prompt => ({ part: 'headlines', system: 'Translate.', input: {}, schema: {}, ...over });
const VIDEO = prompt({ part: 'videos', video: 'https://www.youtube.com/watch?v=abc' });

function setup(start = new Date(2026, 11, 25, 12)) {
  let time = start;
  const db = openDb(':memory:');
  const deps = { db, now: () => time };
  /** Gemini, answering with the given numbers of tokens. */
  const answers = (usageMetadata: object | undefined, { finishReason = 'STOP', status = 200 } = {}) =>
    vi.fn(async () => Response.json({ candidates: [{ content: { parts: [{ text: '{}' }] }, finishReason }], usageMetadata }, { status }));
  const ask = (send: typeof fetch, given = prompt()) => geminiClient('key', MODEL, send, meterOf(deps, MODEL))(given);
  return { deps, db, ask, answers, read: () => readSpending(deps), at: (date: Date) => { time = date; } };
}
const shekels = (dollars: number) => dollars * SHEKELS_PER_DOLLAR;

test('starts with a limit of 25 shekels, and says since when it counts', () => {
  expect(setup().read()).toMatchObject({ spent: 0, limit: 25, reached: false, parts: [], since: new Date(2026, 11, 25, 12).toISOString() });
});

test('every answer is counted by its tokens, also the thinking, and by its part', async () => {
  const { ask, answers, read } = setup();
  await ask(answers({ promptTokenCount: 1_000_000, candidatesTokenCount: 300_000, thoughtsTokenCount: 100_000 }), VIDEO);
  await ask(answers({ promptTokenCount: 1_000_000 }));
  const page = read();
  expect(page.spent).toBeCloseTo(shekels(1.6));
  expect(page.parts.map(({ part }) => part)).toEqual(['videos', 'headlines']);
  expect(page.parts[0].spent).toBeCloseTo(shekels(1.3));
});

test('an answer that cannot be used is paid for too', async () => {
  const { ask, answers, read } = setup();
  await expect(ask(answers({ promptTokenCount: 1_000_000 }, { finishReason: 'MAX_TOKENS' }))).rejects.toThrow('no usable answer');
  expect(read().spent).toBeCloseTo(shekels(0.3));
});

test('a refusal and a lost connection cost nothing', async () => {
  const { ask, answers, read } = setup();
  await expect(ask(answers(undefined, { status: 503 }))).rejects.toThrow();
  await expect(ask(async () => { throw new TypeError('fetch failed'); })).rejects.toThrow();
  expect(read().spent).toBe(0);
});

test('without the numbers of Google, or when the answer took too long, a guess is counted', async () => {
  const { ask, answers, read } = setup();
  await ask(answers(undefined), VIDEO);
  const once = read().spent;
  expect(once).toBeGreaterThan(0.1);
  await expect(ask(async () => { throw new DOMException('too long', 'TimeoutError'); }, VIDEO)).rejects.toThrow();
  expect(read().spent).toBeCloseTo(2 * once);
});

test('at the limit nothing is sent, and a higher limit lets the work go on', async () => {
  const { ask, answers, read, deps } = setup();
  changeLimit(1, deps);
  await ask(answers({ promptTokenCount: 1_100_000 }));
  const send = answers({ promptTokenCount: 1 });
  await expect(ask(send)).rejects.toThrow(SpendingLimitError);
  await expect(ask(send)).rejects.toThrow(LIMIT_REACHED);
  expect(send).not.toHaveBeenCalled();
  expect(read().reached).toBe(true);
  changeLimit(2, deps);
  expect(read()).toMatchObject({ limit: 2, reached: false });
  await ask(send);
  expect(send).toHaveBeenCalledTimes(1);
});

test('a video that would pass the limit is not sent, and the page says that the work stopped', async () => {
  const { ask, answers, read, deps } = setup();
  changeLimit(1, deps);
  await ask(answers({ promptTokenCount: 950_000 })); // 0.94 of 1 shekel
  const send = answers({});
  await expect(ask(send, VIDEO)).rejects.toThrow(SpendingLimitError);
  // From here on nothing is sent, also not something small, so that the page is true.
  await expect(ask(send)).rejects.toThrow(SpendingLimitError);
  expect(send).not.toHaveBeenCalled();
  expect(read()).toMatchObject({ reached: true });
});

test('requests that are still running count, so that several at once do not pass the limit', async () => {
  const { ask, deps } = setup();
  changeLimit(0.3, deps); // room for one video
  let finish = () => {};
  const slow = vi.fn(() => new Promise<Response>((resolve) => { finish = () => resolve(Response.json({ candidates: [{ content: { parts: [{ text: '{}' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 10 } })); }));
  const first = ask(slow, VIDEO);
  await expect(ask(slow, VIDEO)).rejects.toThrow(SpendingLimitError);
  finish();
  await first;
  const second = ask(slow, VIDEO); // the first cost less than was kept for it
  finish();
  await second;
  expect(slow).toHaveBeenCalledTimes(2);
});

test('a limit of zero turns the AI off', async () => {
  const { ask, answers, deps, read } = setup();
  changeLimit(0, deps);
  expect(read().reached).toBe(true);
  await expect(ask(answers({}))).rejects.toThrow(SpendingLimitError);
});

test('a new month starts from zero, with the same limit', async () => {
  const { ask, answers, read, deps, at } = setup();
  changeLimit(1, deps);
  await ask(answers({ promptTokenCount: 2_000_000 }));
  at(new Date(2027, 0, 1, 0, 5));
  expect(read()).toMatchObject({ spent: 0, limit: 1, reached: false, parts: [], since: null });
  await ask(answers({}));
});

test('a model without a known price is named, because its cost is a guess', () => {
  const { deps } = setup();
  expect(readSpending(deps, 'gemini-9').unpriced).toBe('gemini-9');
  expect(readSpending(deps, MODEL).unpriced).toBeUndefined();
});
