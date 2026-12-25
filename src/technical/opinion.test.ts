// @vitest-environment node
import { samplePage } from '@/fixtures/technical/samplePage';
import { GeminiError, type Prompt } from '@/src/news/gemini';
import { opinionInput, opinionPrompt, writeOpinion } from './opinion';
import { opinionSchema } from './schema';

const FIELDS = ['stance', 'summary', 'trend', 'momentum', 'volume', 'levels', 'watchFor'];
const answer = {
  stance: 'bullish', summary: ' Up. ', trend: 'Up on two horizons.', momentum: 'CCI is neutral.',
  volume: 'Below average.', levels: 'Near resistance.', watchFor: 'A close below the 21-day average.',
};
const input = () => opinionInput(samplePage('NVDA', '1d'));
const write = (result: unknown) => writeOpinion(async () => result, input(), 'en', 'some-model', new Date('2026-12-24T22:00:00Z'));

function walk(value: unknown, visit: (key: string, value: unknown) => void, key = ''): void {
  visit(key, value);
  if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, visit, k);
}

test('the input has computed figures only, with at most two decimals', () => {
  const numbers: number[] = [];
  walk(input(), (key, value) => {
    expect(['candles', 'lines', 'points', 'pivots']).not.toContain(key);
    if (typeof value === 'number') numbers.push(value);
  });
  expect(numbers.length).toBeGreaterThan(20);
  for (const n of numbers) expect(String(n)).toMatch(/^-?\d+(\.\d{1,2})?$/);
});

test('the input describes the day, the levels and the channel', () => {
  const page = samplePage('NVDA', '1d');
  const touches = page.levels[0].touches;
  const result = opinionInput({ ...page, asOf: { ...page.asOf, complete: false } });
  expect(result).toMatchObject({ ticker: 'NVDA', asOf: '2026-12-24', sessionComplete: false, channel: { months: 5.71, r2: 0.64 } });
  expect(result.levels[0]).toMatchObject({
    kind: 'resistance', touches: touches.length,
    lastTouch: new Date(Math.max(...touches.map((p) => p.t)) * 1000).toISOString().slice(0, 10),
  });
  expect(result.trendLines[0]).toMatchObject({ kind: 'up', touches: 3 });
});

test('a page without overlays, or with a level the owner added, still gives an input', () => {
  const page = samplePage('NVDA', '1d');
  expect(opinionInput({ ...page, levels: [], trendLines: [], channel: null })).toMatchObject({ levels: [], trendLines: [], channel: null });
  expect(opinionInput({ ...page, levels: [{ ...page.levels[0], touches: [], origin: 'manual' }] }).levels[0]).toMatchObject({ touches: 0, lastTouch: 'none' });
});

test('the prompt asks for seven fields in the language of the interface', () => {
  const he = opinionPrompt(input(), 'he');
  expect(he.system).toMatch(/without a single Latin letter/);
  expect(opinionPrompt(input(), 'en').system).toMatch(/Write in English\.$/);
  const schema = he.schema as { required: string[]; properties: Record<string, unknown> };
  expect(schema.required).toEqual(FIELDS);
  expect(Object.keys(schema.properties)).toEqual(FIELDS);
});

test('the model gets the anchor of a VWAP as a date, and a name that says which way its distance runs', () => {
  const given = input();
  const sent = opinionPrompt(given, 'en').input as { readout: { avwaps: unknown[] } };
  expect(sent.readout.avwaps[0]).toEqual({
    anchorDate: new Date(given.readout.avwaps[0].anchorT * 1000).toISOString().slice(0, 10),
    closePctFromVwap: given.readout.avwaps[0].pctAway,
  });
});

test('a valid answer becomes an opinion', async () => {
  const opinion = await write(answer);
  expect(opinionSchema.parse(opinion)).toEqual({
    ...answer, summary: 'Up.', lang: 'en', model: 'some-model',
    asOfT: samplePage('NVDA', '1d').asOf.t, createdAt: '2026-12-24T22:00:00.000Z',
  });
});

test.each([
  ['another stance', { ...answer, stance: 'buy' }], ['a missing field', { ...answer, volume: undefined }],
  ['an empty field', { ...answer, trend: '  ' }], ['no object', 'bullish'],
])('an answer with %s is not used', async (_, result) => {
  await expect(write(result)).rejects.toThrow(new GeminiError('Gemini gave no usable answer.'));
  await expect(write(result)).rejects.toBeInstanceOf(GeminiError);
});

test('an error of Gemini keeps its own message', async () => {
  const generate = async (prompt: Prompt) => { void prompt; throw new GeminiError('Gemini could not be reached.'); };
  await expect(writeOpinion(generate, input(), 'en', 'm', new Date())).rejects.toThrow('Gemini could not be reached.');
});

test('a Hebrew answer with Latin letters is asked for once more, and kept when the second one fails', async () => {
  const hebrew = Object.fromEntries(Object.keys(answer).map((key) => [key, key === 'stance' ? 'bullish' : 'המחיר מעל ממוצע 200 יום.'])) as typeof answer;
  const mixed = { ...hebrew, momentum: 'מדד CCI ניטרלי.' };
  const ask = async (...answers: unknown[]) => {
    const generate = vi.fn(async (prompt: Prompt): Promise<unknown> => { void prompt; const next = answers.shift(); if (next instanceof Error) throw next; return next; });
    const { momentum } = await writeOpinion(generate, input(), 'he', 'm', new Date());
    return [momentum, generate.mock.calls.length];
  };
  expect(await ask(hebrew)).toEqual([hebrew.momentum, 1]);
  expect(await ask(mixed, hebrew)).toEqual([hebrew.momentum, 2]);
  expect(await ask(mixed, new GeminiError('down'))).toEqual([mixed.momentum, 2]);
});
