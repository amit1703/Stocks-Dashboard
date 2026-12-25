import NVDA from '@/fixtures/sec/NVDA.json';
import SNOW from '@/fixtures/sec/SNOW.json';
import { GET } from '@/app/api/strong-companies/route';
import { openDb } from '@/src/store/db';
import { TECH_COMPANIES } from '@/src/strength/techCompanies';
import type { LiveDeps } from './live';
import { listStrongCompanies } from './strongCompanies';

const DAY = 24 * 60 * 60 * 1000;
const FACTS: Record<string, unknown> = { NVDA, SNOW };
const cikOf = (ticker: string) => 1000 + TECH_COMPANIES.findIndex((c) => c.ticker === ticker);

function setup(more: Partial<LiveDeps> = {}) {
  let time = Date.parse('2026-12-24T12:00:00.000Z');
  let running = 0;
  const seen = { most: 0 };
  const secFetch = vi.fn(async (url: string): Promise<unknown> => {
    if (url.endsWith('company_tickers.json')) return { ...TECH_COMPANIES.map(({ ticker, name }) => ({ cik_str: cikOf(ticker), ticker, title: name })) };
    if (url.includes('/submissions/')) return { sic: '3674' };
    seen.most = Math.max(seen.most, ++running);
    await new Promise((resolve) => setTimeout(resolve, 1));
    running--;
    const ticker = Object.keys(FACTS).find((t) => url.includes(`CIK${String(cikOf(t)).padStart(10, '0')}`));
    if (!ticker) throw new Error('unreachable');
    return FACTS[ticker];
  });
  const deps: LiveDeps = { db: openDb(':memory:'), fetchSecJson: secFetch, hasSecContact: true,
    manual: { id: 'manual', fetchFacts: async () => [] }, alphaVantage: null, reportCalendar: null, candleSources: [], now: () => new Date(time), ...more };
  const factRequests = (ticker: string) => secFetch.mock.calls.filter(([url]) => url.includes(`companyfacts/CIK${String(cikOf(ticker)).padStart(10, '0')}`)).length;
  return { deps, secFetch, seen, factRequests, wait: (ms: number) => { time += ms; } };
}
beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

test('sorts the companies, names those without figures, and loads a few at a time', async () => {
  const { deps, seen } = setup();
  const { strong, others, failed } = await listStrongCompanies(deps);
  expect(strong.map((c) => c.ticker)).toEqual(['NVDA']);
  expect(others).toMatchObject([{ ticker: 'SNOW', name: 'Snowflake', obstacles: [{ kind: 'failed', check: 'margin' }] }]);
  expect(failed).toHaveLength(TECH_COMPANIES.length - 2);
  expect(seen.most).toBeLessThanOrEqual(4);
});

test('a company is loaded again only after three days', async () => {
  const { deps, factRequests, wait } = setup();
  await listStrongCompanies(deps);
  wait(2 * DAY);
  await listStrongCompanies(deps);
  expect(factRequests('NVDA')).toBe(1);
  wait(2 * DAY);
  await listStrongCompanies(deps);
  expect(factRequests('NVDA')).toBe(2);
});

test('stored figures are used while the SEC is unreachable', async () => {
  const { deps, secFetch, wait } = setup();
  await listStrongCompanies(deps);
  wait(5 * DAY);
  secFetch.mockRejectedValue(new Error('unreachable'));
  expect((await listStrongCompanies(deps)).strong.map((c) => c.ticker)).toEqual(['NVDA']);
});

test.each([[true, 'upstream_unavailable'], [false, 'sec_contact_missing']])('nothing at all is an error (contact set: %s)', async (hasSecContact, code) => {
  const { deps } = setup({ hasSecContact, fetchSecJson: async () => { throw new Error('refused'); } });
  await expect(listStrongCompanies(deps)).rejects.toMatchObject({ name: 'UpstreamUnavailableError', code });
});

test('GET /api/strong-companies returns the list, the fastest growing first', async () => {
  const { strong, others } = await (await GET()).json();
  const growths = strong.map((c: { growth: number }) => c.growth);
  expect(growths).toEqual([...growths].sort((a, b) => b - a));
  expect(strong.map((c: { ticker: string }) => c.ticker)).toEqual(['NVDA', 'AMD', 'MSFT']);
  expect(others.map((c: { ticker: string }) => c.ticker)).toContain('SNOW');
});
