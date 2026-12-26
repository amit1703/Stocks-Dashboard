import { CARD_IDS, TILE_IDS, type CardId } from '@/src/contract/ids';
import { companyPageDataSchema } from '@/src/contract/schema';
import type { ViewData } from '@/src/contract/types';
import { buildTables, type PeriodTable } from './derive';
import { detectFiscalYearEndMonth } from './periods';
import { adjustFactsForSplits } from './splits';
import { NVDA_SPLITS, recordedFacts, table } from './testing';
import { buildView } from './view';

const opts = { price: 100 as number | null, currency: 'USD', sourceLabel: 'SEC filings' };
const card = (view: ViewData, id: CardId) => view.cards.find((c) => c.id === id)!;
const points = (view: ViewData, id: CardId, series = 0) => card(view, id).series[series].points.map((p) => p.value);
const isEmpty = (view: ViewData, id: CardId) => card(view, id).series.every((s) => s.points.every((p) => p.value === null && p.qoq === null && p.yoy === null));
const range = (n: number, f: (i: number) => number | null = (i) => 100 + i) => Array.from({ length: n }, (_, i) => f(i));

const complete = (n: number) => ({ revenue: range(n), costOfRevenue: range(n, () => 40), operatingIncome: range(n, () => 20),
  netIncome: range(n, () => 10), epsDiluted: range(n, () => 1), sharesDiluted: range(n, () => 10), operatingCashFlow: range(n, () => 30),
  capex: range(n, () => 5), rnd: range(n, () => 5), sbc: range(n, () => 5), cash: range(n, () => 50), totalDebt: range(n, () => 5),
  inventory: range(n, () => 5), backlog: range(n, () => 500) });

describe('recorded filings', () => {
  const pages = (['NVDA', 'MSFT', 'AMD', 'SNOW', 'NBIS', 'TSM'] as const).map((ticker) => {
    const raw = recordedFacts(ticker);
    const facts = ticker === 'NVDA' ? adjustFactsForSplits(raw, NVDA_SPLITS) : raw;
    const { quarterly, annual } = buildTables(facts, detectFiscalYearEndMonth(facts));
    const view = { ...opts, currency: ticker === 'TSM' ? 'TWD' : 'USD' };
    return { ticker, quarterly: buildView(quarterly, false, view), annual: buildView(annual, true, { ...view, quarterly }) };
  });
  const page = (ticker: string) => pages.find((p) => p.ticker === ticker)!;

  test.each(pages)('$ticker satisfies the page data contract', ({ ticker, quarterly, annual }) => {
    const result = companyPageDataSchema.safeParse({
      company: { ticker, name: ticker, cik: '1', currency: 'USD', companyType: 'other', fiscalYearEndMonth: 12, isForeignFiler: false },
      price: null, nextReport: null, quarterly, annual, notices: [], fetchedAt: '2026-12-24T00:00:00.000Z' });
    expect(result.error?.issues ?? []).toEqual([]);
  });

  test('NVDA: 20 quarters and 5 years, with growth from the first one on', () => {
    const { quarterly, annual } = page('NVDA');
    expect(quarterly.periods).toHaveLength(20);
    expect(annual.periods.map((p) => p.key)).toEqual(['FY2022', 'FY2023', 'FY2024', 'FY2025', 'FY2026']);
    expect(quarterly.cards.filter((c) => c.status !== 'ok').map((c) => c.id)).toEqual(['backlog', 'freeCashFlow', 'capex']); // its backlog is under a quarter of revenue
    expect(card(quarterly, 'capex').note).toBe('No figure was published for Capex in Q1 FY23, Q2 FY23, Q3 FY23.');
    expect(annual.cards.filter((c) => c.status !== 'ok').map((c) => c.id)).toEqual(['backlog']);
    expect(quarterly.tiles[0]).toEqual({ id: 'revenue', metric: 'revenue', unit: 'currency', changeUnit: 'pct', value: 115_844_000_000,
      qoq: expect.closeTo(115_844 / 96_221 - 1), yoy: expect.closeTo(115_844 / 57_006 - 1), period: 'FY2027-Q3' });
  });

  test('MSFT: every card ok in both views', () => {
    const { quarterly, annual } = page('MSFT');
    expect([...quarterly.cards, ...annual.cards].filter((c) => c.status !== 'ok')).toEqual([]);
  });

  test('SNOW: no inventory card, and losses give no P/E', () => {
    const { quarterly } = page('SNOW');
    expect(card(quarterly, 'inventory').status).toBe('notReported');
    expect(isEmpty(quarterly, 'inventory')).toBe(true); // its card also plots revenue growth
    expect(points(quarterly, 'valuation').at(-1)).toBeNull();
    expect(points(quarterly, 'valuation', 1).at(-1)).toBeGreaterThan(0);
  });
});

test('all cards and tiles, in order', () => {
  const view = buildView(table(complete(8)), false, opts);
  expect(view.cards.map((c) => c.id)).toEqual([...CARD_IDS]);
  expect(view.tiles.map((t) => t.id)).toEqual([...TILE_IDS]);
  expect(view.cards.every((c) => c.sourceLabel === 'SEC filings')).toBe(true);
});

test('history before the shown range gives the changes of the oldest shown quarter', () => {
  const view = buildView(table(complete(24)), false, opts);
  expect(view.periods).toHaveLength(20);
  expect(card(view, 'revenue').series[0].points[0]).toMatchObject({ value: 104, yoy: expect.closeTo(0.04) });
  expect(view.cards.filter((c) => c.status !== 'ok')).toEqual([]);
});

describe('valuation', () => {
  const quarterly = table(complete(8));
  const annual = table(complete(3), true);

  test.each([['quarterly', buildView(quarterly, false, opts)], ['annual', buildView(annual, true, { ...opts, quarterly })]])(
    'sits on the latest period of the %s view', (_name, view) => {
      expect(card(view, 'valuation').status).toBe('ok');
      expect(points(view, 'valuation').at(-1)).toBe(25);
      expect(points(view, 'valuation').filter((v) => v !== null)).toHaveLength(1);
    });

  test.each([
    ['no price', { price: null }, quarterly, 'The share price is not available right now.'],
    ['another currency', { currency: 'TWD', price: null }, quarterly, 'Valuation is hidden for companies that do not report in US dollars.'],
    ['three quarters', {}, table(complete(3)), 'Valuation needs four quarters of results.'],
  ])('is unavailable with %s', (_name, change, t, note) => {
    const view = buildView(t, false, { ...opts, ...change });
    expect(card(view, 'valuation')).toMatchObject({ status: 'unavailable', note });
    expect(isEmpty(view, 'valuation')).toBe(true);
  });

  test('is unavailable in the annual view of a company without quarters', () => {
    expect(card(buildView(annual, true, opts), 'valuation').status).toBe('unavailable');
  });
});

describe('partial cards', () => {
  const statusOf = (id: CardId, values: PeriodTable['values'] | Parameters<typeof table>[0], n = 8) => {
    const { status, note } = card(buildView(table({ ...complete(n), ...(values as Parameters<typeof table>[0]) }), false, opts), id);
    return [status, note];
  };

  test('the note names the range with complete data', () => {
    expect(statusOf('capex', { capex: range(8, (i) => (i < 2 ? null : 5)) }))
      .toEqual(['partial', 'Complete data is available from Q3 FY24 to Q4 FY25 only.']);
    expect(statusOf('revenueGrowth', {}, 5)).toEqual(['partial', 'Complete data is available for Q1 FY25 only.']);
  });

  test('gaps inside the range are named, or counted when there are many', () => {
    expect(statusOf('sbc', { sbc: range(8, (i) => (i === 3 ? null : 5)) })).toEqual(['partial', 'No figure was published for Stock-based compensation in Q4 FY24.']);
    expect(statusOf('sbc', { sbc: range(16, (i) => (i % 2 ? null : 5)) }, 16))
      .toEqual(['partial', 'Data runs from Q1 FY24 to Q3 FY27, with 8 of 16 periods incomplete.']);
  });

  test('a series that is not reported at all is named', () => {
    const { totalDebt, ...withoutDebt } = complete(8);
    expect(totalDebt).toBeDefined();
    const view = buildView(table(withoutDebt), false, opts);
    expect(card(view, 'cashDebt')).toMatchObject({ status: 'partial', note: 'Not reported: Total debt.' });
  });

  test('too little history is not called "not reported"', () => {
    expect(statusOf('revenueGrowth', {}, 1)).toEqual(['unavailable', 'There is not enough history to show this yet.']);
    expect(statusOf('revenueGrowth', {}, 3)).toEqual(['partial',
      'Not enough history yet: Revenue growth YoY. Complete data is available from Q2 FY24 to Q3 FY24 only.']);
  });

  test('the annual view has no quarterly growth, and that is not a gap', () => {
    const view = buildView(table(complete(6), true), true, opts);
    expect(card(view, 'revenueGrowth').status).toBe('ok');
  });
});

test('a metric last reported before the shown range is not reported', () => {
  const view = buildView(table({ ...complete(24), inventory: range(24, (i) => (i < 4 ? 5 : null)) }), false, opts);
  expect(card(view, 'inventory').status).toBe('notReported');
  expect(isEmpty(view, 'inventory')).toBe(true);
});

test('a company without periods', () => {
  const view = buildView({ periods: [], values: {} }, false, opts);
  expect(view.cards.every((c) => c.status === 'unavailable' && c.series.every((s) => s.points.length === 0))).toBe(true);
  expect(view.cards[0].note).toBe('No quarterly figures are available for this company.');
  expect(view.tiles.every((t) => t.value === null && t.period === '')).toBe(true);
});
