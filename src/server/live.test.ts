import NVDA from '@/fixtures/sec/NVDA.json';
import TSM from '@/fixtures/sec/TSM.json';
import type { RawFact } from '@/src/sources/types';
import { QuotaExceededError } from '@/src/sources/alphavantage';
import { SecRequestError } from '@/src/sources/sec';
import { recordCall } from '@/src/store/cache';
import { openDb } from '@/src/store/db';
import { CompanyNotFoundError, getCompanyPage } from './company';
import { UpstreamUnavailableError, type LiveDeps } from './live';
import { searchCompanies } from './search';
import { addToWatchlist, listWatchlist, removeFromWatchlist } from './watchlist';

const HOUR = 60 * 60 * 1000;
const TICKERS = {
  0: { cik_str: 1045810, ticker: 'NVDA', title: 'NVIDIA CORP' },
  1: { cik_str: 1046179, ticker: 'TSM', title: 'TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD' },
  2: { cik_str: 1067983, ticker: 'BRK-B', title: 'BERKSHIRE HATHAWAY INC' },
};
const TSM_QUARTER: RawFact = { metric: 'revenue', start: '2026-07-01', end: '2026-09-30', value: 1e12, currency: 'TWD',
  form: 'AV', filed: '2026-09-30', source: 'alphavantage' };

function setup(more: Partial<LiveDeps> = {}) {
  let time = Date.parse('2026-12-24T12:00:00.000Z');
  const secFetch = vi.fn(async (url: string): Promise<unknown> => {
    if (url.endsWith('company_tickers.json')) return TICKERS;
    if (url.includes('/submissions/')) return { sic: '3674' };
    if (url.includes('CIK0001045810')) return NVDA;
    if (url.includes('CIK0001046179')) return TSM;
    throw new SecRequestError(url, 404);
  });
  const alphaVantage = { id: 'alphavantage' as const, fetchFacts: vi.fn(async () => [TSM_QUARTER]) };
  const price = { id: 'finnhub' as const, fetchQuote: vi.fn(async () => (
    { value: 200, currency: 'USD', asOf: '2026-12-24T12:00:00.000Z', source: 'finnhub' as const })) };
  const deps: LiveDeps = { db: openDb(':memory:'), fetchSecJson: secFetch, hasSecContact: true,
    manual: { id: 'manual', fetchFacts: async () => [] }, alphaVantage, price, candleSources: [], now: () => new Date(time), ...more };
  return { deps, secFetch, alphaVantage, price, wait: (ms: number) => { time += ms; } };
}
const texts = (page: { notices: { text: string }[] }) => page.notices.map((n) => n.text);
const down = async () => { throw new Error('unreachable'); };

test('an unknown ticker is not found, and costs only the ticker list', async () => {
  const { deps, secFetch } = setup();
  await expect(getCompanyPage('ZZZZ', deps)).rejects.toBeInstanceOf(CompanyNotFoundError);
  expect(secFetch).toHaveBeenCalledTimes(1);
});

test('SEC data is fetched once in 24 hours, and the price every 15 minutes', async () => {
  const { deps, secFetch, price, wait } = setup();
  const page = await getCompanyPage('nvda', deps);
  expect(page.company).toMatchObject({ ticker: 'NVDA', name: 'NVIDIA CORP', cik: '0001045810', companyType: 'semiconductor' });
  expect(page.price?.value).toBe(200);
  expect(secFetch).toHaveBeenCalledTimes(3);
  wait(23 * HOUR);
  const again = await getCompanyPage('NVDA', deps);
  expect(again.quarterly).toEqual(page.quarterly);
  expect(secFetch).toHaveBeenCalledTimes(3);
  expect(price.fetchQuote).toHaveBeenCalledTimes(2);
  wait(10 * 60 * 1000);
  await getCompanyPage('NVDA', deps);
  expect(price.fetchQuote).toHaveBeenCalledTimes(2);
  wait(HOUR);
  await getCompanyPage('NVDA', deps);
  expect(secFetch).toHaveBeenCalledTimes(5);
});

test('two requests at the same time share the work', async () => {
  const { deps, secFetch, alphaVantage } = setup();
  await Promise.all([getCompanyPage('TSM', deps), getCompanyPage('TSM', deps)]);
  expect(secFetch).toHaveBeenCalledTimes(3);
  expect(alphaVantage.fetchFacts).toHaveBeenCalledTimes(1);
});

test('a dot in a ticker finds the SEC spelling with a dash', async () => {
  const { deps } = setup();
  expect((await getCompanyPage('BRK.B', deps)).company.ticker).toBe('BRK-B');
});

test('Alpha Vantage is asked only for foreign filers, once in 7 days', async () => {
  const { deps, alphaVantage, wait } = setup();
  await getCompanyPage('NVDA', deps);
  expect(alphaVantage.fetchFacts).not.toHaveBeenCalled();
  const page = await getCompanyPage('TSM', deps);
  expect(page.quarterly.periods.map((p) => p.key)).toEqual(['FY2026-Q3']);
  expect(page.quarterly.cards[0].sourceLabel).toBe('Alpha Vantage');
  wait(6 * 24 * HOUR);
  await getCompanyPage('TSM', deps);
  expect(alphaVantage.fetchFacts).toHaveBeenCalledTimes(1);
  wait(2 * 24 * HOUR);
  await getCompanyPage('TSM', deps);
  expect(alphaVantage.fetchFacts).toHaveBeenCalledTimes(2);
});

test('quarters kept by hand come before Alpha Vantage', async () => {
  const { deps, alphaVantage } = setup({ manual: { id: 'manual',
    fetchFacts: async () => [{ ...TSM_QUARTER, form: '6-K', source: 'manual' }] } });
  expect((await getCompanyPage('TSM', deps)).quarterly.cards[0].sourceLabel).toBe('Company results releases (6-K)');
  expect(alphaVantage.fetchFacts).not.toHaveBeenCalled();
});

test('Alpha Vantage is not called when 22 calls are already counted today', async () => {
  const { deps, alphaVantage } = setup();
  for (let i = 0; i < 22; i++) recordCall(deps.db, 'alphavantage', deps.now());
  const page = await getCompanyPage('TSM', deps);
  expect(alphaVantage.fetchFacts).not.toHaveBeenCalled();
  expect(texts(page)[0]).toMatch(/only once a year\. .*daily limit/);
});

test('a used-up quota falls back to the stored quarters and gives their date', async () => {
  const { deps, alphaVantage, wait } = setup();
  await getCompanyPage('TSM', deps);
  wait(8 * 24 * HOUR);
  alphaVantage.fetchFacts.mockRejectedValue(new QuotaExceededError('25 requests per day'));
  const page = await getCompanyPage('TSM', deps);
  expect(page.quarterly.periods).toHaveLength(1);
  expect(texts(page)[0]).toBe('Quarterly figures were last updated on Dec 24, 2026.');
});

test('without keys the page opens and says what a key would add', async () => {
  const { deps } = setup({ alphaVantage: null, price: null });
  expect(texts(await getCompanyPage('TSM', deps))[0]).toMatch(/only once a year\. .*ALPHAVANTAGE_API_KEY/);
  const nvda = await getCompanyPage('NVDA', deps);
  expect(nvda.price).toBeNull();
  expect(nvda.quarterly.cards.at(-1)!.note).toBe('Add a Finnhub API key to see valuation.');
});

test('an unreachable SEC serves the stored figures with a notice', async () => {
  const { deps, secFetch, wait } = setup();
  const page = await getCompanyPage('NVDA', deps);
  wait(30 * HOUR);
  secFetch.mockImplementation(down);
  const stale = await getCompanyPage('NVDA', deps);
  expect(stale.quarterly).toEqual(page.quarterly);
  expect(stale.company.companyType).toBe('semiconductor');
  expect(texts(stale)).toEqual(['The SEC could not be reached. These figures were last updated on Dec 24, 2026.']);
});

test('an unreachable SEC without stored figures is an upstream error that names a missing contact', async () => {
  const reachable = setup({ fetchSecJson: down });
  await expect(getCompanyPage('NVDA', reachable.deps)).rejects.toMatchObject({ code: 'upstream_unavailable' });
  const { deps } = setup({ fetchSecJson: down, hasSecContact: false });
  await expect(getCompanyPage('NVDA', deps)).rejects.toBeInstanceOf(UpstreamUnavailableError);
  await expect(searchCompanies('nv', deps)).rejects.toMatchObject({ code: 'sec_contact_missing' });
});

test('a failing price service keeps the last price, or leaves valuation out with the reason', async () => {
  const { deps, price, wait } = setup();
  price.fetchQuote.mockRejectedValueOnce(new Error('down'));
  const without = await getCompanyPage('NVDA', deps);
  expect(without.quarterly.cards.at(-1)!.note).toBe('The share price is not available right now.');
  await getCompanyPage('NVDA', deps);
  wait(HOUR);
  price.fetchQuote.mockRejectedValueOnce(new Error('down'));
  const page = await getCompanyPage('NVDA', deps);
  expect(page.price?.value).toBe(200);
  expect(texts(page)).toEqual(['The share price could not be updated. It is from Dec 24, 2026.']);
});

test('search uses the SEC list, and an old list is refreshed without waiting', async () => {
  const { deps, secFetch, wait } = setup();
  expect(await searchCompanies('nvid', deps)).toEqual([{ ticker: 'NVDA', name: 'NVIDIA CORP' }]);
  await searchCompanies('taiw', deps);
  expect(secFetch).toHaveBeenCalledTimes(1);
  wait(8 * 24 * HOUR);
  secFetch.mockImplementation(down);
  expect(await searchCompanies('taiw', deps)).toHaveLength(1);
  expect(secFetch).toHaveBeenCalledTimes(2);
});

test('the watchlist is stored and never fetches', async () => {
  const { deps, secFetch, price, alphaVantage } = setup();
  await getCompanyPage('NVDA', deps);
  vi.clearAllMocks();
  await addToWatchlist('nvda', deps);
  await addToWatchlist('TSM', deps);
  const [nvda, tsm] = await listWatchlist(deps);
  expect(nvda).toMatchObject({ ticker: 'NVDA', name: 'NVIDIA CORP', price: 200, priceAsOf: '2026-12-24T12:00:00.000Z' });
  expect(nvda.revenueGrowthYoY).toBeGreaterThan(0);
  expect(nvda).toMatchObject({ period: expect.stringMatching(/^Q\d FY\d\d$/), revenue: expect.any(Number), currency: 'USD' });
  expect(nvda.revenueTrend!.at(-1)).toBe(nvda.revenue);
  expect(tsm).toEqual({ ticker: 'TSM', name: 'TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD', price: null, priceAsOf: null, revenueGrowthYoY: null,
    period: null, revenue: null, currency: undefined, revenueTrend: [] });
  await removeFromWatchlist('nvda', deps);
  expect((await listWatchlist(deps)).map((i) => i.ticker)).toEqual(['TSM']);
  for (const fetcher of [secFetch, price.fetchQuote, alphaVantage.fetchFacts]) expect(fetcher).not.toHaveBeenCalled();
});

test('a 404 counts as no filings even when the error class comes from another module copy', async () => {
  const notFound = Object.assign(new Error('answered 404'), { name: 'SecRequestError', status: 404 });
  const { deps, secFetch } = setup();
  const original = secFetch.getMockImplementation()!;
  secFetch.mockImplementation(async (url) => { if (url.includes('CIK0001067983')) throw notFound; return original(url); });
  expect(texts(await getCompanyPage('BRK-B', deps))[0]).toMatch(/no financial statements/);
});

test('a preferred share does not get the multiples of the common share', async () => {
  const { deps, secFetch } = setup();
  const original = secFetch.getMockImplementation()!;
  secFetch.mockImplementation(async (url) => (url.endsWith('company_tickers.json')
    ? { 0: { cik_str: 1045810, ticker: 'NVDA-PC', title: 'NVIDIA CORP' } } : original(url)));
  const page = await getCompanyPage('NVDA-PC', deps);
  expect(page.quarterly.cards.at(-1)).toMatchObject({ status: 'unavailable', note: 'Valuation is shown only for common shares.' });
});

test('a failed Alpha Vantage load is not repeated for six hours', async () => {
  const { deps, alphaVantage, wait } = setup();
  alphaVantage.fetchFacts.mockRejectedValue(new Error('down'));
  await getCompanyPage('TSM', deps);
  await getCompanyPage('TSM', deps);
  expect(alphaVantage.fetchFacts).toHaveBeenCalledTimes(1);
  wait(7 * HOUR);
  await getCompanyPage('TSM', deps);
  expect(alphaVantage.fetchFacts).toHaveBeenCalledTimes(2);
});

test('an empty answer does not replace stored figures', async () => {
  const { deps, secFetch, alphaVantage, wait } = setup();
  await getCompanyPage('TSM', deps);
  wait(8 * 24 * HOUR);
  alphaVantage.fetchFacts.mockResolvedValue([]);
  secFetch.mockImplementation(async (url) => { throw new SecRequestError(url, 404); });
  const page = await getCompanyPage('TSM', deps);
  expect(page.quarterly.periods).toHaveLength(1);
  expect(page.annual.periods).toHaveLength(5);
  expect(texts(page)[0]).toMatch(/last updated on Dec 24, 2026.*Quarterly figures were last updated/);
});

test('two foreign companies at the same time stay under the daily limit', async () => {
  const { deps, alphaVantage, secFetch } = setup();
  const original = secFetch.getMockImplementation()!;
  secFetch.mockImplementation(async (url) => (url.endsWith('company_tickers.json')
    ? { ...TICKERS, 3: { cik_str: 1046179, ticker: 'TSMWF', title: 'TSM ORDINARY' } } : original(url)));
  for (let i = 0; i < 20; i++) recordCall(deps.db, 'alphavantage', deps.now());
  alphaVantage.fetchFacts.mockImplementation(async () => {
    for (let i = 0; i < 3; i++) { recordCall(deps.db, 'alphavantage', deps.now()); await Promise.resolve(); }
    return [TSM_QUARTER];
  });
  await Promise.all([getCompanyPage('TSM', deps), getCompanyPage('TSMWF', deps)]);
  expect(alphaVantage.fetchFacts).toHaveBeenCalledTimes(1);
});
