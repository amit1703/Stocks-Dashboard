import { loadSamplePage } from '@/fixtures';
import type { MetricId } from '@/src/contract/ids';
import type { CompanyPageData } from '@/src/contract/types';
import { assessStrength } from './strength';

const NOW = new Date('2026-12-24T12:00:00.000Z');

/** A healthy company with eight quarters: each metric is the same in all of them, or a list with the oldest first. */
function company(change: Partial<Record<MetricId, number | null | (number | null)[]>> = {}): CompanyPageData {
  const page = loadSamplePage('NVDA')!;
  const figures = { revenue: 100, revenueGrowthYoY: 0.2, operatingMargin: 0.3, netMargin: 0.25, freeCashFlow: 10,
    cashAndInvestments: 50, totalDebt: 40, ...change };
  const view = page.quarterly;
  view.periods = view.periods.slice(-8);
  for (const series of view.cards.flatMap((card) => card.series)) {
    const value = figures[series.metric as keyof typeof figures];
    series.points = series.points.slice(-8).map((point, i) => ({ ...point, value: (Array.isArray(value) ? value[i] : value) ?? null }));
  }
  return page;
}
const check = (change?: Parameters<typeof company>[0]) => assessStrength(company(change), NOW)!;
const failed = (name: string) => [{ kind: 'failed', check: name }];
const last4 = (before: number | null, after: number | null) => [before, before, before, before, after, after, after, after];

test('a healthy company passes, and its figures are of the last twelve months', () => {
  expect(check()).toMatchObject({ obstacles: [], concerns: [], currency: 'USD',
    growth: 0.2, freeCashFlow: 40, cash: 50, netCash: 10, period: 'Q3 FY27' });
  expect(check().margin).toEqual({ metric: 'operatingMargin', value: expect.closeTo(0.3) });
});

test.each([
  ['growth under 10%', { revenueGrowthYoY: 0.09 }, 'growth'],
  ['a margin under 20% that does not improve', { operatingMargin: 0.19 }, 'margin'],
  ['a margin under 10%, although it improves', { operatingMargin: last4(0.02, 0.09) }, 'margin'],
  ['twelve months of negative free cash flow', { freeCashFlow: -1 }, 'cashFlow'],
  ['debt that takes more than three years of cash flow', { totalDebt: 171 }, 'debt'],
] as const)('%s keeps a company off the list', (_, change, name) => {
  expect(check(change as Parameters<typeof company>[0])).toMatchObject({ obstacles: failed(name) });
});

test('a margin of 10% is enough when it improves', () => {
  expect(check({ operatingMargin: last4(0.08, 0.12) })).toMatchObject({ obstacles: [] });
});

test('debt of up to three years of free cash flow is reasonable', () => {
  expect(check({ totalDebt: 170 })).toMatchObject({ obstacles: [], netCash: -120 });
});

test('a company that reports no debt passes, and nothing is said about its debt', () => {
  expect(check({ totalDebt: null })).toMatchObject({ obstacles: [], netCash: null });
});

test('a debt that is reported once a year counts for the whole year', () => {
  expect(check({ totalDebt: [null, null, null, null, 40, null, null, null] }).netCash).toBe(10);
});

test('a missing figure is not taken for a bad one', () => {
  expect(check({ freeCashFlow: [10, 10, 10, 10, 10, null, 10, 10], totalDebt: 500 })).toMatchObject({
    freeCashFlow: null, obstacles: [{ kind: 'missing', check: 'cashFlow' }] });
});

test('without an operating margin the net margin is checked', () => {
  expect(check({ operatingMargin: null }).margin).toEqual({ metric: 'netMargin', value: expect.closeTo(0.25) });
});

test('a quarter with more revenue weighs more in the margin', () => {
  expect(check({ revenue: [1, 1, 1, 1, 100, 100, 100, 300], operatingMargin: last4(0.5, 0.5).with(7, 0.1) }).margin.value).toBeCloseTo(0.3);
});

test('growth is compared with that of a year earlier', () => {
  expect(check({ revenueGrowthYoY: last4(0.2, 0.26) }).concerns).toEqual([]);
  expect(check({ revenueGrowthYoY: last4(0.4, 0.2) })).toMatchObject({ obstacles: [], concerns: ['growsSlower'] });
});

test('a lower margin and a negative last quarter are named on a company that still passes', () => {
  expect(check({ operatingMargin: last4(0.4, 0.3), freeCashFlow: last4(10, 10).with(7, -1) }))
    .toMatchObject({ obstacles: [], concerns: ['marginDown', 'cashFlowTurned'] });
});

test('every check has a result, also when a figure is missing', () => {
  expect(check().checks).toEqual({ growth: 'passed', margin: 'passed', cashFlow: 'passed', debt: 'passed' });
  expect(check({ revenueGrowthYoY: null, operatingMargin: 0.05, freeCashFlow: -1, totalDebt: 40 }).checks)
    .toEqual({ growth: 'missing', margin: 'failed', cashFlow: 'failed', debt: 'passed' });
});

test('a debt that cannot be measured is missing, and does not keep a company off the list twice', () => {
  expect(check({ freeCashFlow: -1, totalDebt: 500 })).toMatchObject({ checks: { debt: 'missing' }, obstacles: failed('cashFlow') });
  expect(check({ cashAndInvestments: null })).toMatchObject({ checks: { debt: 'missing' }, obstacles: [] });
});

test('the cash flow and the debt of a financial company are not relevant, and do not count against it', () => {
  const lender = company({ operatingMargin: null, freeCashFlow: null, cashAndInvestments: null, totalDebt: null });
  lender.company.isFinancial = true;
  expect(assessStrength(lender, NOW)).toMatchObject({
    checks: { growth: 'passed', margin: 'passed', cashFlow: 'notApplicable', debt: 'notApplicable' }, obstacles: [] });
});

test('figures that are too old are not judged', () => {
  expect(assessStrength(loadSamplePage('TSM')!, NOW)).toMatchObject({ obstacles: [{ kind: 'outdated' }] });
});

test('a company that reports once a year is judged by its years', () => {
  expect(assessStrength(loadSamplePage('TSM')!, new Date('2025-06-01'))).toMatchObject({ obstacles: [], period: 'FY24' });
});

test('a fund without any figures is left out', () => {
  const page = loadSamplePage('NVDA')!;
  page.quarterly.periods = [];
  page.annual.periods = [];
  expect(assessStrength(page, NOW)).toBeNull();
});
