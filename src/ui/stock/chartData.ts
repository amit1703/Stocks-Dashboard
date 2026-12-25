import type { Unit } from '@/src/contract/ids';
import { formatValue } from '@/src/contract/format';
import type { CardData, Period } from '@/src/contract/types';

export interface ChartRow {
  period: string;
  label: string;
  calendarLabel: string;
  [metric: string]: number | string | null;
}

/** One row per period, oldest first, limited to the last `count` periods. */
export function toChartRows(card: CardData, periods: Period[], count: number): ChartRow[] {
  const first = Math.max(0, periods.length - count);
  return periods.slice(first).map((p, i) => {
    const row: ChartRow = { period: p.key, label: p.label, calendarLabel: p.calendarLabel };
    for (const s of card.series) row[s.metric] = s.points[first + i]?.value ?? null;
    return row;
  });
}

const YEARS = { 20: 5, 12: 3, 4: 2 } as const;

/** How many periods the range setting (5Y = 20, 3Y = 12, 1Y = 4) shows in each view. */
export function visibleCount(view: 'quarterly' | 'annual', range: 20 | 12 | 4): number {
  return view === 'quarterly' ? range : YEARS[range];
}

type Extent = { min: number; max: number };

function extent(values: (number | null)[]): Extent {
  const known = values.filter((v) => v !== null);
  return { min: Math.min(0, ...known), max: Math.max(0, ...known) };
}

/** The smallest of 1, 2, 5, 10, 20, 50… that is at least `value`. */
function roundStep(value: number): number {
  const exponent = Math.floor(Math.log10(value));
  const digit = [1, 2, 5, 10].find((d) => d * 10 ** exponent >= value * (1 - 1e-9))!;
  return Number(`${digit}e${exponent}`);
}

function stepFor({ min, max }: Extent, below: number, above: number): number | null {
  if ((min < 0 && below === 0) || (max > 0 && above === 0)) return null;
  const needed = Math.max(below ? -min / below : 0, above ? max / above : 0);
  return needed === 0 ? 1 : roundStep(needed);
}

/**
 * Round ticks for scales that share one plot: each includes zero and covers its values, and all have the same number
 * of steps above and below zero, between `min` and `max` in all. The split is the one that wastes the least height.
 */
function ticksFor(ranges: Extent[], min: number, max: number): number[][] {
  let best = { score: -1, steps: ranges.map(() => 1), below: 0, total: min };
  for (let total = min; total <= max; total++) {
    for (let below = 0; below <= total; below++) {
      const steps = ranges.map((range) => stepFor(range, below, total - below));
      if (!steps.every((step) => step !== null)) continue;
      // A scale without figures has nothing to waste, so it leaves the choice to the others.
      const score = ranges.reduce((all, { min: low, max: high }, i) => all * (high === low && ranges.length > 1 ? 1 : (high - low) / (steps[i] * total)), 1);
      if (score > best.score + 1e-9) best = { score, steps, below, total };
    }
  }
  return best.steps.map((step) => Array.from({ length: best.total + 1 }, (_, i) => Number(((i - best.below) * step).toPrecision(12))));
}

/** Round tick values that include zero and cover every value, using between `min` and `max` steps. */
export const axisTicks = (values: (number | null)[], min = 3, max = 6): number[] => ticksFor([extent(values)], min, max)[0];

/**
 * Ticks for two scales in one plot, such as bars with a line of another measure over them. Zero is on the same grid
 * line of both, and so is every other tick, so that one set of grid lines serves both and neither starts above zero.
 */
export function sharedTicks(left: (number | null)[], right: (number | null)[], min = 3, max = 6): { left: number[]; right: number[] } {
  const [leftTicks, rightTicks] = ticksFor([extent(left), extent(right)], min, max);
  return { left: leftTicks, right: rightTicks };
}

/** formatValue without an empty decimal part: '$50B' instead of '$50.0B'. */
export function formatTick(value: number, unit: Unit, currency?: string): string {
  const text = formatValue(value, unit, currency);
  return unit === 'perShare' ? text : text.replace(/\.0+(?=\D*$)/, '');
}
