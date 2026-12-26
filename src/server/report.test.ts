// @vitest-environment node
import { loadSamplePage } from '@/fixtures';
import type { Generate } from '@/src/news/gemini';
import { openDb } from '@/src/store/db';
import type { ReadingDeps } from './gemini';
import { againstExpectations, getReport, NoReleaseError, readReport } from './report';

const page = () => loadSamplePage('MSFT')!; // its latest quarter ended on September 30, 2026
const RELEASE = '<p>Microsoft first quarter results. Revenue was up. Backlog of $683 billion.</p>';
const INDEX = '<tr><td><a href="/Archives/edgar/data/789019/1/ex99.htm">ex99.htm</a></td><td>EX-99.1</td></tr>';
const answer = { whatHappened: 'Backlog reached $683 billion.', outlook: '', business: '', management: '', concerns: '', keyFigures: [] };
const CALL = { transcript: [{ speaker: 'Operator', title: null, content: 'Welcome to the first quarter call.' }] };
const EARNINGS = { quarterlyEarnings: [{ fiscalDateEnding: '2026-09-30', reportedDate: '2026-10-28', reportedEPS: '4.1', estimatedEPS: '3.9' }] };
const ESTIMATES = { estimates: [{ date: '2026-09-30', horizon: 'fiscal quarter', revenue_estimate_average: '80000000000', eps_estimate_average: '3.9' }] };

function setup({ releases = ['r1'] as string[], hasKey = true } = {}) {
  let now = Date.parse('2026-12-26T09:00:00Z');
  const filed = [...releases];
  const asked = vi.fn(async (...[service]: [string, Record<string, string>]): Promise<unknown> =>
    ({ EARNINGS_CALL_TRANSCRIPT: CALL, EARNINGS, EARNINGS_ESTIMATES: ESTIMATES })[service]);
  const fetchSecText = vi.fn(async (url: string) => (url.endsWith('-index.htm') ? INDEX : RELEASE));
  const live = {
    db: openDb(':memory:'), now: () => new Date(now), fetchSecText, askAlphaVantage: hasKey ? asked : null,
    fetchSecJson: async () => ({ filings: { recent: {
      accessionNumber: filed, acceptanceDateTime: filed.map(() => '2026-10-28T20:05:00.000Z'), form: filed.map(() => '8-K'),
      items: filed.map(() => '2.02'), primaryDocument: filed.map(() => 'main.htm'), size: filed.map(() => 1),
    } } }),
  } as unknown as ReadingDeps['live'];
  const generate = vi.fn<Generate>(async () => answer);
  return { live, generate, asked, fetchSecText, filed, deps: { live, generate, model: 'm' } satisfies ReadingDeps, wait: (ms: number) => { now += ms; } };
}

test('a report is written once from the release and the call, and again after a newer release', async () => {
  const { deps, live, generate, asked, filed, wait } = setup();
  expect(await readReport(page(), 'en', live)).toBeNull();
  const report = await getReport(page(), 'en', deps);
  expect(report).toMatchObject({ whatHappened: answer.whatHappened, withCall: true, release: { url: 'https://www.sec.gov/Archives/edgar/data/789019/r1/ex99.htm' } });
  expect(generate.mock.calls[0][0].input).toEqual({ release: 'Microsoft first quarter results. Revenue was up. Backlog of $683 billion.', call: 'Operator: Welcome to the first quarter call.' });
  expect(asked).toHaveBeenCalledWith('EARNINGS_CALL_TRANSCRIPT', { symbol: 'MSFT', quarter: '2027Q1' });
  expect(await getReport(page(), 'en', deps)).toEqual(report);
  expect(await readReport(page(), 'en', live)).toEqual(report);
  expect(generate).toHaveBeenCalledTimes(1);
  filed.unshift('r2');
  wait(13 * 60 * 60 * 1000);
  expect(await readReport(page(), 'en', live)).toBeNull();
});

test('without an Alpha Vantage key the release is enough, and nothing is said about expectations', async () => {
  const { deps, live } = setup({ hasKey: false });
  const report = await getReport(page(), 'en', deps);
  expect(report!.withCall).toBe(false);
  expect(await againstExpectations(page(), report!, live)).toBeNull();
});

test('without a release nothing is sent to the model', async () => {
  const { deps, generate } = setup({ releases: [] });
  await expect(getReport(page(), 'en', deps)).rejects.toBeInstanceOf(NoReleaseError);
  expect(generate).not.toHaveBeenCalled();
});

test('the results are set against the expectations, with two requests for each release', async () => {
  const { deps, live, asked } = setup();
  const report = (await getReport(page(), 'en', deps))!;
  asked.mockClear();
  const revenue = page().quarterly.tiles[0].value;
  const expected = { revenue: { actual: revenue, expected: 8e10 }, eps: { actual: 4.1, expected: 3.9 }, next: null };
  expect(await againstExpectations(page(), report, live)).toEqual(expected);
  expect(await againstExpectations(page(), report, live)).toEqual(expected);
  expect(asked).toHaveBeenCalledTimes(2);
}, 15_000);

test('results that Alpha Vantage does not have yet are asked for again after six hours', async () => {
  const { deps, live, asked, wait } = setup();
  const report = (await getReport(page(), 'en', deps))!;
  asked.mockResolvedValue({});
  expect(await againstExpectations(page(), report, live)).toBeNull();
  const calls = asked.mock.calls.length;
  expect(await againstExpectations(page(), report, live)).toBeNull();
  expect(asked).toHaveBeenCalledTimes(calls);
  wait(7 * 60 * 60 * 1000);
  await againstExpectations(page(), report, live);
  expect(asked.mock.calls.length).toBeGreaterThan(calls);
}, 20_000);
