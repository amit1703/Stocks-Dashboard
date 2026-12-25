import { loadSamplePage } from '@/fixtures';
import type { CardId } from '@/src/contract/ids';
import { axisTicks, formatTick, sharedTicks, toChartRows, visibleCount } from './chartData';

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

describe('axisTicks', () => {
  test('starts at zero when nothing is negative and covers the largest value', () => {
    const ticks = axisTicks([10, 73, null]);
    expect(ticks[0]).toBe(0);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(73);
  });

  test('includes zero and both ends when the values change sign', () => {
    const ticks = axisTicks([-300, 900]);
    expect(ticks).toContain(0);
    expect(ticks[0]).toBeLessThanOrEqual(-300);
    expect(ticks.at(-1)).toBeGreaterThanOrEqual(900);
  });

  test('handles all-negative and all-missing data', () => {
    const ticks = axisTicks([-5, -2]);
    expect(ticks[0]).toBeLessThanOrEqual(-5);
    expect(ticks).toContain(0);
    expect(axisTicks([null])).toContain(0);
  });

  test('keeps to the number of steps asked for', () => {
    expect(axisTicks([0.1, 0.47], 2, 3).length).toBeLessThanOrEqual(4);
  });
});

describe('sharedTicks', () => {
  test('two scales in one plot have the same number of steps, both from zero, and each covers its values', () => {
    const { left, right } = sharedTicks([10e9, 65e9, null], [0.4, 2.7]);
    expect(right).toHaveLength(left.length);
    expect([left[0], right[0]]).toEqual([0, 0]);
    expect(left.at(-1)).toBeGreaterThanOrEqual(65e9);
    expect(right.at(-1)).toBeGreaterThanOrEqual(2.7);
  });

  test('a line that goes under zero over bars that do not: zero is on the same grid line of both', () => {
    const { left, right } = sharedTicks([20, 73], [-0.2, 2.6]);
    expect(right).toHaveLength(left.length);
    expect(right[0]).toBeLessThanOrEqual(-0.2);
    expect(right.indexOf(0)).toBeGreaterThan(0);
    expect(left.indexOf(0)).toBe(right.indexOf(0));
  });

  test('a scale without figures leaves the other as it would be alone', () => {
    expect(sharedTicks([10, 73], [null]).left).toEqual(axisTicks([10, 73]));
    expect(sharedTicks([-300, 900], []).left).toEqual(axisTicks([-300, 900]));
  });
});

test('formatTick drops an empty decimal part', () => {
  expect(formatTick(50e9, 'currency', 'USD')).toBe('$50B');
  expect(formatTick(0.25, 'percent')).toBe('25%');
  expect(formatTick(2.5e9, 'currency', 'TWD')).toBe('TWD 2.5B');
  expect(formatTick(0.5, 'perShare', 'USD')).toBe('$0.50');
  expect(formatTick(0, 'currency', 'USD')).toBe('$0');
});
