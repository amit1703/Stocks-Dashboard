import type { CardId } from '@/src/contract/ids';
import { companyPageDataSchema } from '@/src/contract/schema';
import type { CompanyPageData, StockPrice } from '@/src/contract/types';
import { recordedFacts } from '@/src/metrics/testing';
import { createManualSource } from '@/src/sources/manual';
import type { RawFact } from '@/src/sources/types';
import { getOverride } from '@/src/store/overrides';
import { assemblePage, type AssembleInput } from './assemble';
import { companyTypeFromSic, isFinancialCompany } from './companyType';

const NO_QUARTERS = 'Quarterly data is not available for this company because it reports to the SEC only once a year.';
const quote: StockPrice = { value: 100, currency: 'USD', asOf: '2026-12-23T00:00:00.000Z', change: 0.01, high52w: 120, low52w: 60, source: 'yahoo' };

function input(ticker: string, secFacts: RawFact[], more: Partial<AssembleInput> = {}): AssembleInput {
  return { ticker, name: `${ticker} Inc`, cik: '0000000001', secFacts, foreignQuarterFacts: [], foreignSource: null,
    quote, nextReport: null, override: getOverride(ticker), now: new Date('2026-12-24T12:00:00.000Z'), ...more };
}
const build = (ticker: Parameters<typeof recordedFacts>[0], more: Partial<AssembleInput> = {}) =>
  assemblePage(input(ticker, recordedFacts(ticker), more));
const card = (page: CompanyPageData, id: CardId, view: 'quarterly' | 'annual' = 'quarterly') =>
  page[view].cards.find((c) => c.id === id)!;
const texts = (page: CompanyPageData) => page.notices.map((n) => n.text);
const expectValid = (page: CompanyPageData) => expect(companyPageDataSchema.safeParse(page).error?.issues ?? []).toEqual([]);

test('company type follows the SEC industry code', () => {
  expect(['3674', '7370', '7372', '7374', '7375', '6021', undefined].map(companyTypeFromSic))
    .toEqual(['semiconductor', 'software', 'software', 'software', 'other', 'other', 'other']);
});

test('NVDA: 20 quarters from the SEC, on one share basis', () => {
  const page = build('NVDA', { sic: '3674' });
  expectValid(page);
  expect(page.company).toMatchObject({ companyType: 'semiconductor', currency: 'USD', fiscalYearEndMonth: 1, isForeignFiler: false });
  expect(page.quarterly.periods).toHaveLength(20);
  expect(card(page, 'revenue').series[0].points.at(-1)!.value).toBe(115_844_000_000);
  expect(card(page, 'revenue').sourceLabel).toBe('SEC filings (10-Q, 10-K)');
  expect(card(page, 'valuation').status).toBe('ok');
  expect(card(page, 'valuation', 'annual').status).toBe('ok');
  expect(page.notices).toEqual([]);
  expect(page.price).toEqual(quote);
  expect(page.fetchedAt).toBe('2026-12-24T12:00:00.000Z');
});

test('NBIS: quarters from the results releases, years from the SEC, nothing before 2024', async () => {
  const foreignQuarterFacts = await createManualSource().fetchFacts({ ticker: 'NBIS', cik: '' });
  const page = build('NBIS', { foreignQuarterFacts, foreignSource: 'manual', sic: '7370' });
  expectValid(page);
  expect(page.company).toMatchObject({ isForeignFiler: true, companyType: 'hyperscaler' });
  expect(page.quarterly.periods[0].key).toBe('FY2024-Q3');
  expect(page.annual.periods.map((p) => p.key)).toEqual(['FY2024', 'FY2025']);
  expect([...page.quarterly.periods, ...page.annual.periods].every((p) => p.end >= '2024-01-01')).toBe(true);
  expect(card(page, 'revenue').sourceLabel).toBe('Company results releases (6-K)');
  expect(card(page, 'revenue', 'annual').sourceLabel).toBe('SEC filings (20-F)');
  expect(texts(page)[0]).toBe('Figures before the mid-2024 separation from Yandex describe a different business and are hidden.');
  expect(texts(page)).toContainEqual(expect.stringMatching(/cost of revenue excluding depreciation/i));
  expect(texts(page)).not.toContain(NO_QUARTERS);
});

test('TSM: no quarters and no valuation, and the page says why', () => {
  const page = build('TSM', { quarterlyHint: 'Add a key.' });
  expectValid(page);
  expect(page.company).toMatchObject({ isForeignFiler: true, currency: 'TWD' });
  expect(page.quarterly.periods).toEqual([]);
  expect(texts(page)).toEqual([`${NO_QUARTERS} Add a key.`, 'The latest figures available for this company are for the period that ended on Dec 31, 2024. It may have published newer reports.']);
  expect(card(page, 'valuation').status).toBe('unavailable');
  expect(card(page, 'valuation', 'annual').status).toBe('unavailable');
});

test('quarters in another currency than the annual reports are not mixed in', () => {
  const foreignQuarterFacts: RawFact[] = [{ metric: 'revenue', start: '2024-07-01', end: '2024-09-30', value: 5,
    currency: 'USD', form: 'AV', filed: '2024-09-30', source: 'alphavantage' }];
  const page = build('TSM', { foreignQuarterFacts, foreignSource: 'alphavantage' });
  expect(page.company.currency).toBe('TWD');
  expect(page.quarterly.periods).toEqual([]);
  expect(texts(page)[0]).toBe('Quarterly data is hidden because it is in another currency than the annual reports.');
});

test('quarters from Alpha Vantage say why EPS is missing and which share count they use', () => {
  const quarter = (metric: RawFact['metric'], value: number, currency: string | null = 'TWD'): RawFact => ({ metric, value, currency,
    start: '2026-07-01', end: '2026-09-30', form: 'AV', filed: '2026-09-30', source: 'alphavantage' });
  const page = build('TSM', { foreignSource: 'alphavantage',
    foreignQuarterFacts: [quarter('revenue', 1.5e12), quarter('netIncome', 7e11), quarter('sharesDiluted', 2.6e10, null)] });
  expectValid(page);
  expect(card(page, 'earnings').note).toBe('Alpha Vantage does not provide EPS.');
  expect(card(page, 'earnings', 'annual').note).toBeUndefined();
  expect(texts(page)).toEqual(['Quarterly EPS is empty because Alpha Vantage, the source of these quarters, does not include it in '
    + 'its statements. The annual view has EPS from the SEC. Quarterly share counts are shares outstanding, not diluted shares.']);
});

test('SNOW: inventory is not reported', () => {
  const page = build('SNOW', { sic: '7372' });
  expectValid(page);
  expect(page.company.companyType).toBe('software');
  expect(card(page, 'inventory').status).toBe('notReported');
});

test('a share count that jumps after an unclear restatement is named in a notice', () => {
  const facts = recordedFacts('AMD').map((f) =>
    f.metric !== 'sharesDiluted' ? f : f.end > '2026-01-01' ? { ...f, value: f.value * 2 } : { ...f, unclearBasis: true });
  expect(texts(assemblePage(input('AMD', facts)))).toContain('Some share figures may not be adjusted for a stock split.');
});

test('new shares are not called a split (Snowflake, listed in 2020)', () => {
  expect(texts(build('SNOW', { sic: '7372' }))).toEqual([]);
});

test('a financial company is one with the code of a bank, broker or lender and without an operating profit', () => {
  const some = (metric: RawFact['metric'], end: string): RawFact => ({ metric, start: null, end, value: 1, currency: 'USD', form: '10-Q', filed: end, source: 'sec' });
  const sofi = [some('netIncome', '2026-09-30'), some('operatingIncome', '2021-03-31')];
  expect(['6199', '6211', '6021', '7372', '6331', undefined].map((sic) => isFinancialCompany(sic, sofi))).toEqual([true, true, true, false, false, false]);
  expect(isFinancialCompany('6199', [...sofi, some('operatingIncome', '2026-09-30')])).toBe(false); // Coinbase
});

test('a financial company shows only the figures that fit it, and says why', () => {
  const facts = recordedFacts('MSFT').filter((f) => f.metric !== 'operatingIncome');
  const page = assemblePage(input('BANK', facts, { sic: '6021' }));
  expectValid(page);
  expect(page.company.isFinancial).toBe(true);
  expect(texts(page)).toEqual([expect.stringMatching(/^This is a financial company/)]);
  for (const id of ['freeCashFlow', 'capex', 'cashDebt', 'inventory'] as const) {
    expect(card(page, id)).toMatchObject({ status: 'notReported', note: 'Not shown for a financial company.' });
  }
  expect(card(page, 'margins')).toMatchObject({ status: 'partial', note: 'Gross and operating margin do not fit a financial company.' });
  expect(card(page, 'margins').series.map((s) => s.points.at(-1)!.value !== null)).toEqual([false, false, true]);
  expect(['revenue', 'earnings', 'shares', 'valuation'].map((id) => card(page, id as CardId).status)).toEqual(['ok', 'ok', 'ok', 'ok']);
  expect(assemblePage(input('MSFT', facts, { sic: '7372' })).company).not.toHaveProperty('isFinancial');
});

test('a symbol without structured filings gives an empty page with a reason', () => {
  const page = assemblePage(input('SPY', []));
  expectValid(page);
  expect(page.company.isForeignFiler).toBe(false);
  expect(texts(page)).toEqual(['The SEC has no financial statements for this symbol. It may be a fund, or a company that listed recently.']);
});

test('stale data is a warning, and a missing price explains itself', () => {
  const page = build('NVDA', { quote: null, staleNotice: 'Old figures.' });
  expect(page.notices).toEqual([{ level: 'warn', text: 'Old figures.' }]);
  expect(card(page, 'valuation').note).toBe('The share price is not available right now.');
});

test('a share that is not common keeps its price, without multiples', () => {
  const page = build('NVDA', { noMultiples: 'Common shares only.' });
  expect(page.price).toEqual(quote);
  expect(card(page, 'valuation')).toMatchObject({ status: 'unavailable', note: 'Common shares only.' });
});
