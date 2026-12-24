import { loadSamplePage } from '@/fixtures';
import type { CardId } from '@/src/contract/ids';
import { axisTicks, formatTick, stackScales, toChartRows, visibleCount } from './chartData';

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

test('stackScales keeps the lower scale in a strip under the upper one', () => {
  const { domain, toPlot } = stackScales([-50, 0, 50, 100], [-0.2, 0, 0.2, 0.4]);
  expect(domain[1]).toBe(100);
  expect(toPlot(-0.2)).toBeCloseTo(domain[0]);
  expect(toPlot(0.4)).toBeLessThan(-50);
  expect(toPlot(0.4)).toBeGreaterThan(toPlot(0));
});

test('formatTick drops an empty decimal part', () => {
  expect(formatTick(50e9, 'currency', 'USD')).toBe('$50B');
  expect(formatTick(0.25, 'percent')).toBe('25%');
  expect(formatTick(2.5e9, 'currency', 'TWD')).toBe('TWD 2.5B');
  expect(formatTick(0.5, 'perShare', 'USD')).toBe('$0.50');
  expect(formatTick(0, 'currency', 'USD')).toBe('$0');
});
