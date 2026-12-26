import { CARD_DEFS, CARD_IDS, METRIC_UNITS, TILE_IDS, type MetricId } from './ids';
import { companyPageDataSchema } from './schema';
import type { CompanyPageData, Period, Series, ViewData } from './types';

const quarter: Period = { key: 'FY2026-Q3', fiscalYear: 2026, fiscalQuarter: 3, label: 'Q3 FY26',
  start: '2026-07-01', end: '2026-09-30', calendarLabel: 'Jul–Sep 2026' };
const year: Period = { key: 'FY2025', fiscalYear: 2025, fiscalQuarter: null, label: 'FY25',
  start: '2025-01-01', end: '2025-12-31', calendarLabel: 'Jan–Dec 2025' };

const changeUnit = (metric: MetricId) => (METRIC_UNITS[metric] === 'percent' ? 'pp' : 'pct');

function makeSeries(metric: MetricId, period: Period): Series {
  return { metric, unit: METRIC_UNITS[metric], changeUnit: changeUnit(metric),
    points: [{ period: period.key, value: 1, qoq: null, yoy: null, source: 'sample' }] };
}

function makeView(period: Period): ViewData {
  return {
    periods: [period],
    tiles: TILE_IDS.map((id) => ({ id, metric: id, unit: METRIC_UNITS[id], changeUnit: changeUnit(id),
      value: 1, qoq: null, yoy: null, period: period.key })),
    cards: CARD_IDS.map((id) => ({ id, status: 'ok', sourceLabel: 'Sample data',
      series: CARD_DEFS[id].series.map((s) => makeSeries(s.metric, period)) })),
  };
}

function makePage(): CompanyPageData {
  return {
    company: { ticker: 'TEST', name: 'Test Corp', cik: '0000000001', currency: 'USD', companyType: 'other',
      fiscalYearEndMonth: 12, isForeignFiler: false },
    price: null, nextReport: null, quarterly: makeView(quarter), annual: makeView(year), notices: [],
    fetchedAt: '2026-12-24T00:00:00.000Z',
  };
}

const accepts = (page: CompanyPageData) => companyPageDataSchema.safeParse(page).success;

test('accepts a minimal valid page', () => {
  expect(companyPageDataSchema.parse(makePage())).toEqual(makePage());
});

test('accepts a company with no quarterly periods', () => {
  const page = makePage();
  page.quarterly.periods = [];
  for (const card of page.quarterly.cards) for (const s of card.series) s.points = [];
  for (const tile of page.quarterly.tiles) Object.assign(tile, { value: null, period: '' });
  expect(accepts(page)).toBe(true);
});

const breakages: [string, (page: CompanyPageData) => void][] = [
  ['12 cards', (p) => { p.quarterly.cards.pop(); }],
  ['cards out of order', (p) => { p.quarterly.cards.reverse(); }],
  ['tiles out of order', (p) => { p.annual.tiles.reverse(); }],
  ['a series with fewer points than periods', (p) => { p.quarterly.cards[0].series[0].points = []; }],
  ['a point for a different period', (p) => { p.quarterly.cards[0].series[0].points[0].period = 'FY2020-Q1'; }],
  ['a percent series with changeUnit pct', (p) => { p.quarterly.cards[3].series[0].changeUnit = 'pct'; }],
  ['a unit that does not belong to the metric', (p) => { p.quarterly.cards[0].series[0].unit = 'shares'; }],
  ['a notReported card that has a value', (p) => { p.quarterly.cards[11].status = 'notReported'; }],
  ['a QoQ change in the annual view', (p) => { p.annual.cards[0].series[0].points[0].qoq = 0.1; }],
  ['a tile with a QoQ change in the annual view', (p) => { p.annual.tiles[0].qoq = 0.1; }],
  ['an annual period in the quarterly view', (p) => { p.quarterly.periods[0].fiscalQuarter = null; }],
];

test.each(breakages)('rejects %s', (_name, breakIt) => {
  const page = makePage();
  breakIt(page);
  expect(accepts(page)).toBe(false);
});
