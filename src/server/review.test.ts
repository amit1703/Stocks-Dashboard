// @vitest-environment node
import { loadSamplePage } from '@/fixtures';
import type { Generate } from '@/src/news/gemini';
import { openDb } from '@/src/store/db';
import { CompanyNotFoundError, getCompanyPage } from './company';
import { NoGeminiKeyError, type ReadingDeps } from './gemini';
import { getReview, readReview } from './review';

vi.mock('./company', async (original) => ({ ...await original<typeof import('./company')>(), getCompanyPage: vi.fn() }));

const text = 'א.';
const setup = () => {
  const generate = vi.fn<Generate>(async () => ({ summary: text, growth: text, profitability: text, cash: text, balance: text, watchFor: text }));
  const live = { db: openDb(':memory:'), fetchSecJson: async () => ({}), now: () => new Date('2026-12-25T12:00:00Z') } as unknown as ReadingDeps['live'];
  return { generate, deps: { live, generate, model: 'test-model' } satisfies ReadingDeps };
};
const page = () => loadSamplePage('NVDA')!;
beforeEach(() => { vi.mocked(getCompanyPage).mockImplementation(async () => page()); });

test('a review is written once for a report and a language, also when two tabs ask', async () => {
  const { generate, deps } = setup();
  expect(await readReview('NVDA', 'he', deps)).toBeNull();
  const [first, again] = await Promise.all([getReview('NVDA', 'he', deps), getReview('nvda', 'he', deps)]);
  expect(first).toMatchObject({ summary: text, period: 'Q3 FY27', lang: 'he', model: 'test-model', createdAt: '2026-12-25T12:00:00.000Z' });
  expect(again).toEqual(first);
  // There is no release here. That is told to the one who asked, and the summary of the figures stands without it.
  expect(first).toMatchObject({ report: null, reportProblem: expect.stringContaining('could not be read') });
  expect(await readReview('NVDA', 'he', deps)).toEqual({ ...first, reportProblem: undefined });
  expect(generate).toHaveBeenCalledTimes(1);
  expect(await readReview('NVDA', 'en', deps)).toBeNull();
});

test('a new price keeps the review, and new figures ask for another', async () => {
  const { generate, deps } = setup();
  await getReview('NVDA', 'he', deps);
  const later = page();
  later.price!.value = 999;
  later.fetchedAt = '2026-12-26T00:00:00.000Z';
  vi.mocked(getCompanyPage).mockResolvedValueOnce(later);
  await getReview('NVDA', 'he', deps);
  expect(generate).toHaveBeenCalledTimes(1);
  const reported = page();
  reported.quarterly.cards[0].series[0].points.at(-1)!.value = 1e11;
  vi.mocked(getCompanyPage).mockResolvedValue(reported);
  expect(await readReview('NVDA', 'he', deps)).toBeNull();
  await getReview('NVDA', 'he', deps);
  expect(generate).toHaveBeenCalledTimes(2);
});

test('without a key a stored review still shows, and a new one is refused', async () => {
  const { deps } = setup();
  const first = await getReview('NVDA', 'he', deps);
  const keyless = { ...deps, generate: null };
  expect(await getReview('NVDA', 'he', keyless)).toEqual({ ...first, reportProblem: undefined });
  await expect(getReview('NVDA', 'en', keyless)).rejects.toBeInstanceOf(NoGeminiKeyError);
});

test('a company without results has no review', async () => {
  const empty = page();
  for (const view of [empty.quarterly, empty.annual]) Object.assign(view, { periods: [], cards: [], tiles: [] });
  vi.mocked(getCompanyPage).mockResolvedValue(empty);
  await expect(getReview('NVDA', 'he', setup().deps)).rejects.toBeInstanceOf(CompanyNotFoundError);
});
