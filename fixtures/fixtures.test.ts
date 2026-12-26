import { companyPageDataSchema } from '@/src/contract/schema';
import type { CardData, CompanyPageData, ViewData } from '@/src/contract/types';
import type { CardId, MetricId } from '@/src/contract/ids';
import { loadSamplePage, SAMPLE_TICKERS } from './index';

const load = (ticker: string): CompanyPageData => {
  const page = loadSamplePage(ticker);
  if (!page) throw new Error(`no sample page for ${ticker}`);
  return page;
};
const card = (view: ViewData, id: CardId): CardData => view.cards.find((c) => c.id === id)!;
const points = (view: ViewData, id: CardId, metric: MetricId) =>
  card(view, id).series.find((s) => s.metric === metric)!.points;
const values = (view: ViewData, id: CardId, metric: MetricId) => points(view, id, metric).map((p) => p.value);

test.each(SAMPLE_TICKERS)('%s satisfies the page data contract', (ticker) => {
  expect(companyPageDataSchema.parse(load(ticker)).company.ticker).toBe(ticker);
});

test('unknown tickers have no sample page', () => {
  expect(loadSamplePage('ZZZZ')).toBeNull();
});

test.each([
  ['NVDA', 'FY2027-Q3', '2026-10-25'],
  ['MSFT', 'FY2027-Q1', '2026-09-30'],
  ['AMD', 'FY2026-Q3', '2026-09-26'],
  ['SNOW', 'FY2027-Q3', '2026-10-31'],
])('%s has 20 quarters up to %s, and 5 years', (ticker, key, end) => {
  const { quarterly, annual } = load(ticker);
  expect(quarterly.periods).toHaveLength(20);
  expect(quarterly.periods.at(-1)).toMatchObject({ key, end });
  expect(annual.periods).toHaveLength(5);
});

test('periods follow each other without gaps', () => {
  for (const ticker of SAMPLE_TICKERS) {
    const { periods } = load(ticker).quarterly;
    for (let i = 1; i < periods.length; i++) {
      expect(Date.parse(periods[i].start) - Date.parse(periods[i - 1].end)).toBe(24 * 60 * 60 * 1000);
    }
  }
});

test('changes and margins agree with the values they come from', () => {
  const { quarterly } = load('NVDA');
  const revenue = points(quarterly, 'revenue', 'revenue');
  const last = revenue.length - 1;
  expect(revenue[last].qoq).toBeCloseTo(revenue[last].value! / revenue[last - 1].value! - 1);
  expect(revenue[last].yoy).toBeCloseTo(revenue[last].value! / revenue[last - 4].value! - 1);
  expect(values(quarterly, 'revenueGrowth', 'revenueGrowthYoY')[last]).toBeCloseTo(revenue[last].yoy!);
  expect(values(quarterly, 'freeCashFlow', 'fcfMargin')[last])
    .toBeCloseTo(values(quarterly, 'freeCashFlow', 'freeCashFlow')[last]! / revenue[last].value!);
});

test('NVDA: known latest quarter, gaps only in capex, split-adjusted history', () => {
  const { quarterly, annual, price } = load('NVDA');
  expect(values(quarterly, 'revenue', 'revenue').at(-1)).toBe(115_844_000_000);
  expect(quarterly.periods.at(-1)!.calendarLabel).toBe('Aug–Oct 2026');
  expect(quarterly.cards.filter((c) => c.status !== 'ok').map((c) => [c.id, c.note])).toEqual([
    ['backlog', 'The backlog is small next to revenue, so it is not shown.'],
    ['freeCashFlow', 'No figure was published for Free cash flow in Q1 FY23, Q2 FY23, Q3 FY23.'],
    ['capex', 'No figure was published for Capex in Q1 FY23, Q2 FY23, Q3 FY23.']]);
  expect(annual.cards.filter((c) => c.status !== 'ok').map((c) => c.id)).toEqual(['backlog']);
  expect(price).toMatchObject({ currency: 'USD', source: 'sample' });
  expect(values(quarterly, 'valuation', 'pe').filter((v) => v !== null)).toHaveLength(1);
  for (const [id, metric] of [['shares', 'sharesDiluted'], ['earnings', 'epsDiluted']] as const) {
    expect(points(quarterly, id, metric).filter((p) => p.flags?.includes('splitAdjusted')).length).toBeGreaterThan(0);
  }
});

test('MSFT: every card ok', () => {
  expect(load('MSFT').quarterly.cards.every((c) => c.status === 'ok')).toBe(true);
});

test('AMD: exactly one quarter with a loss, and valuation waits for a price', () => {
  const { quarterly } = load('AMD');
  expect(values(quarterly, 'earnings', 'netIncome').filter((v) => v! < 0)).toHaveLength(1);
  expect(card(quarterly, 'valuation')).toMatchObject({
    status: 'unavailable', note: 'The share price is not available right now.' });
});

test('SNOW: inventory not reported, a loss in every quarter', () => {
  const { quarterly } = load('SNOW');
  expect(card(quarterly, 'inventory').status).toBe('notReported');
  expect(values(quarterly, 'earnings', 'netIncome').every((v) => v! < 0)).toBe(true);
});

test('NBIS: short history of a foreign filer', () => {
  const page = load('NBIS');
  const { quarterly, annual } = page;
  expect(page.company.isForeignFiler).toBe(true);
  expect(quarterly.periods).toHaveLength(9);
  expect(quarterly.periods[0].key).toBe('FY2024-Q3');
  const revenue = points(quarterly, 'revenue', 'revenue');
  expect(revenue.at(-1)!.value).toBe(980_800_000);
  expect(revenue.map((p) => p.yoy === null)).toEqual([true, true, true, true, false, false, false, false, false]);
  expect(card(quarterly, 'revenueGrowth').status).toBe('partial');
  expect(card(quarterly, 'revenueGrowth').note).toBeTruthy();
  expect(card(quarterly, 'inventory').status).toBe('notReported');
  expect(annual.periods.map((p) => p.key)).toEqual(['FY2024', 'FY2025']);
  expect(values(annual, 'revenue', 'revenue')).toEqual([91_500_000, 529_800_000]);
  expect(page.notices.map((n) => n.text)).toEqual([
    'Figures before the mid-2024 separation from Yandex describe a different business and are hidden.',
    'Nebius reports cost of revenue excluding depreciation, so its gross margin looks higher than that of companies that include it.']);
});

test('TSM: only annual figures, in TWD, so valuation is hidden', () => {
  const { company, quarterly, annual } = load('TSM');
  expect(company).toMatchObject({ currency: 'TWD', isForeignFiler: true });
  expect(quarterly.periods).toEqual([]);
  expect(annual.periods.map((p) => p.key)).toEqual(['FY2020', 'FY2021', 'FY2022', 'FY2023', 'FY2024']);
  expect(card(annual, 'valuation')).toMatchObject({
    status: 'unavailable', note: 'Valuation is hidden for companies that do not report in US dollars.' });
});
