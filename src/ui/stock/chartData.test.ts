import { loadSamplePage } from '@/fixtures';
import type { CardId } from '@/src/contract/ids';
import { alignedAxes, formatTick, toChartRows, visibleCount } from './chartData';

const nvda = loadSamplePage('NVDA')!.quarterly;
const card = (id: CardId) => nvda.cards.find((c) => c.id === id)!;

test('visibleCount maps the range to quarters or years', () => {
  expect([20, 12, 4].map((r) => visibleCount('quarterly', r as 20 | 12 | 4))).toEqual([20, 12, 4]);
  expect([20, 12, 4].map((r) => visibleCount('annual', r as 20 | 12 | 4))).toEqual([5, 3, 2]);
});

test('toChartRows keeps the last periods, oldest first', () => {
  const rows = toChartRows(card('revenue'), nvda.periods, 12);
  expect(rows).toHaveLength(12);
  expect(rows.at(-1)).toMatchObject({
    period: 'FY2027-Q3', label: 'Q3 FY27', calendarLabel: 'Aug–Oct 2026', revenue: 115_844_000_000,
  });
});

test('toChartRows returns every period when there are fewer than asked for', () => {
  expect(toChartRows(card('revenue'), nvda.periods, 99)).toHaveLength(nvda.periods.length);
});

test('a missing value stays null in the row', () => {
  const revenue = structuredClone(card('revenue'));
  revenue.series[0].points.at(-1)!.value = null;
  expect(toChartRows(revenue, nvda.periods, 4).at(-1)!.revenue).toBeNull();
});

describe('alignedAxes', () => {
  const zeroIndex = (ticks: number[]) => ticks.indexOf(0);

  test('starts at zero when nothing is negative and covers the largest value', () => {
    const { left } = alignedAxes([10, 73, null], []);
    expect(left[0]).toBe(0);
    expect(left.at(-1)).toBeGreaterThanOrEqual(73);
  });

  test('puts zero at the same height on both axes when only one goes negative', () => {
    const { left, right } = alignedAxes([-300, 900], [0.1, 0.5]);
    expect(zeroIndex(left)).toBeGreaterThan(0);
    expect(zeroIndex(right)).toBe(zeroIndex(left));
    expect(right).toHaveLength(left.length);
    expect(left[0]).toBeLessThanOrEqual(-300);
    expect(left.at(-1)).toBeGreaterThanOrEqual(900);
  });

  test('handles all-negative and all-missing data', () => {
    const { left } = alignedAxes([-5, -2], []);
    expect(left[0]).toBeLessThanOrEqual(-5);
    expect(left).toContain(0);
    expect(alignedAxes([null], [null]).left).toContain(0);
  });
});

test('formatTick drops an empty decimal part', () => {
  expect(formatTick(50e9, 'currency', 'USD')).toBe('$50B');
  expect(formatTick(0.25, 'percent')).toBe('25%');
  expect(formatTick(2.5e9, 'currency', 'TWD')).toBe('TWD 2.5B');
  expect(formatTick(0.5, 'perShare', 'USD')).toBe('$0.50');
  expect(formatTick(0, 'currency', 'USD')).toBe('$0');
});
