// @vitest-environment node
import { loadSamplePage, SAMPLE_TICKERS } from '@/fixtures';
import { GeminiError, type Generate } from '@/src/news/gemini';
import { MESSAGES } from '@/src/i18n/messages';
import { assessStrength, CHECKS } from '@/src/strength/strength';
import { reviewInput, reviewPrompt, writeReview } from './review';

const page = (ticker = 'NVDA') => loadSamplePage(ticker)!;
const NOW = new Date('2026-12-24T12:00:00.000Z');
const input = (ticker = 'NVDA', lang: 'en' | 'he' = 'en') => reviewInput(page(ticker), lang, NOW)!;
const good = { summary: 'Growing.', growth: 'Revenue grew.', profitability: 'Margins hold.', cash: 'Cash comes in.', balance: 'More cash than debt.', watchFor: 'Margins.' };
const answers = (...list: unknown[]) => {
  const generate = vi.fn<Generate>();
  for (const one of list) if (one instanceof Error) generate.mockRejectedValueOnce(one); else generate.mockResolvedValueOnce(one);
  return generate;
};

test('the input has the last eight quarters as the page shows them, without a name, a price or a multiple', () => {
  const given = input();
  expect(given.latest).toBe('Q3 FY27 (Aug–Oct 2026)');
  expect(given.periods).toHaveLength(8);
  expect(given.figures.growth![0]).toEqual({
    name: 'Revenue', history: expect.arrayContaining(['$57.0B', '$115.8B']), changeFromYearAgo: '+103.2%', changeFromPreviousQuarter: '+20.4%',
  });
  expect(JSON.stringify(given)).not.toMatch(/NVIDIA|NVDA|212\.4|P\/E/);
  const names = Object.values(given.figures).flat().map(({ name }) => name);
  expect(new Set(names).size).toBe(names.length);
});

test.each(SAMPLE_TICKERS)('%s: the Hebrew input has no Latin letters in its figures', (ticker) => {
  const { latest, periods, figures, checks } = input(ticker, 'he');
  const texts = [latest, ...periods, ...(checks ?? []).flatMap((check) => Object.values(check)), ...Object.values(figures).flat().flatMap((f) => Object.values(f).flat())];
  expect(texts.filter((text) => /[A-Za-z]/.test(text))).toEqual([]);
});

test('a company without quarters gives years, and one without results gives nothing', () => {
  expect(input('TSM').periods).toEqual(['FY20', 'FY21', 'FY22', 'FY23', 'FY24']);
  const empty = page();
  for (const view of [empty.quarterly, empty.annual]) Object.assign(view, { periods: [], cards: [], tiles: [] });
  expect(reviewInput(empty, 'en', NOW)).toBeNull();
});

test('a figure that may come from a stock split is left out', () => {
  const split = page();
  const shares = split.quarterly.cards.find((card) => card.id === 'shares')!.series[0];
  shares.points.at(-1)!.flags = ['possibleSplit'];
  const names = (given = input()) => given.figures.balance!.map(({ name }) => name);
  expect(names()).toContain('Diluted shares');
  expect(names(reviewInput(split, 'en', NOW)!)).not.toContain('Diluted shares');
});

test('the prompt asks only about sections that have figures', () => {
  const given = input();
  delete given.figures.balance;
  expect((reviewPrompt(given, 'en').schema as { required: string[] }).required).toEqual(['summary', 'growth', 'profitability', 'cash', 'watchFor']);
  expect(reviewPrompt(given, 'he').system).toMatch(/without a single Latin letter/);
});

test('figures of the input are accepted in any usual form, with one request', async () => {
  const generate = answers({ ...good, growth: 'Revenue rose 103.2 percent to $115.8B in Q3 FY27.', profitability: 'Gross margin was 75% in Q2.' });
  const review = await writeReview(generate, input(), 'en');
  expect(review.sections.growth).toMatch(/115\.8/);
  expect(review.sections.profitability).toMatch(/75%/);
  expect(generate).toHaveBeenCalledTimes(1);
});

test('an invented figure is asked about once more, and left out when it stays', async () => {
  const invented = { ...good, growth: 'Revenue grew 999%.' };
  const fixed = await writeReview(answers(invented, { ...good, growth: 'Fixed.', cash: 'Other.' }), input(), 'en');
  expect(fixed.sections).toEqual({ growth: 'Fixed.', profitability: good.profitability, cash: good.cash, balance: good.balance });
  for (const second of [invented, new GeminiError('down')]) {
    const generate = answers(invented, second);
    const { sections, summary } = await writeReview(generate, input(), 'en');
    expect(sections).not.toHaveProperty('growth');
    expect(summary).toBe('Growing.');
    expect(generate).toHaveBeenCalledTimes(2);
  }
  const wrong = { ...good, summary: 'Revenue is $999B.' };
  await expect(writeReview(answers(wrong, wrong), input(), 'en')).rejects.toThrow('Gemini gave no usable answer.');
});

test('a percentage does not pass for another kind of figure', async () => {
  const wrong = { ...good, growth: 'Revenue grew 115.8%.' };
  expect((await writeReview(answers(wrong, wrong), input(), 'en')).sections).not.toHaveProperty('growth');
});

test('Hebrew with Latin letters is asked for again, and still shown when it stays', async () => {
  const hebrew: Record<string, string> = { ...Object.fromEntries(Object.keys(good).map((id) => [id, 'ההכנסות עלו ב-103.2 אחוזים ל-115.8 מיליארד דולר.'])) };
  const mixed = { ...hebrew, cash: 'ה-FCF עלה.' };
  const once = answers(hebrew);
  await writeReview(once, input('NVDA', 'he'), 'he');
  expect(once).toHaveBeenCalledTimes(1);
  expect((await writeReview(answers(mixed, hebrew), input('NVDA', 'he'), 'he')).sections.cash).toBe(hebrew.cash);
  expect((await writeReview(answers(mixed, mixed), input('NVDA', 'he'), 'he')).sections.cash).toBe(mixed.cash);
});

test('an answer of another shape, or a failure, is an error', async () => {
  for (const answer of [null, 'text', { summary: 1 }]) await expect(writeReview(answers(answer), input(), 'en')).rejects.toThrow(GeminiError);
  await expect(writeReview(answers(new GeminiError('down')), input(), 'en')).rejects.toThrow('down');
});

test('the model gets the results of the four checks to explain, and gives no rating of its own', () => {
  const page = loadSamplePage('NBIS')!;
  const given = reviewInput(page, 'en', NOW)!;
  const strength = assessStrength(page, NOW)!;
  expect(given.checks!.map(({ result }) => result)).toEqual(CHECKS.map((id) => MESSAGES.en.checks.results[strength.checks[id]]));
  expect(given.checks![0]).toEqual({ name: 'Growth', result: 'Passes', reason: 'Revenue grew at least 10% in a year.' });
  const { system, schema } = reviewPrompt(given, 'en');
  expect((schema as { required: string[] }).required).not.toContain('state');
  expect(system).toMatch(/no rating of your own/);
});

test('figures that are too old to be checked are sent without checks', () => {
  expect(input('TSM')).not.toHaveProperty('checks');
});
