import { computeSeries } from './compute';
import { table } from './testing';

const values = (s: { points: { value: number | null }[] } | null) => s!.points.map((p) => p.value);
const six = table({ revenue: [100, 110, 121, 133, 150, 165], costOfRevenue: [40, 44, 48, 53, 60, 66],
  operatingCashFlow: [10, 12, 14, 16, 18, 20], capex: [5, 5, 5, 20, 5, 5], cash: [1, 2, 3, 4, 5, 6] });
const s = computeSeries(six, false);

test('changes against the previous quarter and the same quarter a year earlier', () => {
  expect(s.revenue!.points[5]).toMatchObject({ value: 165, qoq: expect.closeTo(0.10), yoy: expect.closeTo(0.5) });
  expect(s.revenue!.points[3].yoy).toBeNull(); // fewer than 5 quarters
  expect(s.revenue!.points[0].qoq).toBeNull();
  expect(s.revenue).toMatchObject({ metric: 'revenue', unit: 'currency', changeUnit: 'pct' });
});

test('margins, with changes in percentage points', () => {
  expect(s.grossMargin!.points[5].value).toBeCloseTo(0.6);
  expect(s.grossMargin!.changeUnit).toBe('pp');
  expect(s.fcfMargin!.points[5]).toMatchObject({ value: expect.closeTo(15 / 165), qoq: expect.closeTo(15 / 165 - 13 / 150) });
  expect(s.capexPctRevenue!.points[0].value).toBeCloseTo(0.05);
});

test('free cash flow, growth and cash', () => {
  expect(values(s.freeCashFlow)).toEqual([5, 7, 9, -4, 13, 15]);
  expect(s.freeCashFlow!.points[4].qoq).toBeNull(); // no percentage against a negative figure
  expect(s.revenueGrowthYoY!.points[5].value).toBeCloseTo(0.5);
  expect(s.revenueGrowthYoY!.points[5].qoq).toBeCloseTo(0.5 - 0.5);
  expect(s.revenueGrowthQoQ!.points[5].value).toBeCloseTo(0.1);
  expect(values(s.cashAndInvestments)).toEqual([1, 2, 3, 4, 5, 6]); // no short-term investments reported
});

test('a metric is null when what it needs is not reported', () => {
  expect(s.inventory).toBeNull();
  expect(s.inventoryGrowthYoY).toBeNull();
  expect(s.operatingMargin).toBeNull();
  expect(computeSeries(table({ cash: [1] }), false).revenueGrowthYoY).toBeNull();
});

test('missing never becomes zero', () => {
  const gap = computeSeries(table({ revenue: [100, 110, null, 133, 150], costOfRevenue: [40, 44, 48, null, 60],
    operatingCashFlow: [1, 1, 1, 1, 1], capex: [1, null, 1, 1, 1] }), false);
  expect(gap.revenueGrowthQoQ!.points[3].value).toBeNull();
  expect(gap.revenueGrowthQoQ!.points[2].value).toBeNull();
  expect(gap.revenue!.points[3].qoq).toBeNull();
  expect(values(gap.grossMargin)).toEqual([expect.closeTo(0.6), expect.closeTo(0.6), null, null, expect.closeTo(0.6)]);
  expect(gap.freeCashFlow!.points[1].value).toBeNull();
});

test('reported gross profit is used before revenue minus cost', () => {
  const g = computeSeries(table({ revenue: [100, 100], costOfRevenue: [40, 40], grossProfit: [55, null] }), false);
  expect(g.grossProfit!.points.map((p) => [p.value, p.source])).toEqual([[55, 'sec'], [60, 'computed']]);
});

test('annual changes are against the previous year, and never QoQ', () => {
  const a = computeSeries(table({ revenue: [100, 150, 300] }, true), true);
  expect(a.revenue!.points.map((p) => p.yoy)).toEqual([null, 0.5, 1]);
  expect(Object.values(a).every((x) => !x || x.points.every((p) => p.qoq === null))).toBe(true);
  expect(values(a.revenueGrowthYoY)).toEqual([null, 0.5, 1]);
  expect(values(a.revenueGrowthQoQ)).toEqual([null, null, null]);
});

test('points carry their source and flags', () => {
  const t = table({ revenue: [1, null] });
  t.values.revenue![0] = { value: 1, source: 'manual', flags: ['derived'] };
  const { revenue, revenueGrowthYoY } = computeSeries(t, false);
  expect(revenue!.points).toEqual([
    { period: 'FY2024-Q1', value: 1, qoq: null, yoy: null, source: 'manual', flags: ['derived'] },
    { period: 'FY2024-Q2', value: null, qoq: null, yoy: null, source: 'manual' }]);
  expect(revenueGrowthYoY!.points[0].source).toBe('computed');
});
