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

function ticks(step: number, below: number, above: number): number[] {
  return Array.from({ length: below + above + 1 }, (_, i) => Number(((i - below) * step).toPrecision(12)));
}

/**
 * Round tick values for the left and right axis. Both always include zero, and get the same number
 * of ticks above and below it, so one zero line and one set of gridlines is true for both axes.
 */
export function alignedAxes(
  leftValues: (number | null)[], rightValues: (number | null)[],
): { left: number[]; right: number[] } {
  const axes = [extent(leftValues), extent(rightValues)];
  let best = { score: -1, steps: [1, 1], below: 0, above: 4 };
  for (let total = 3; total <= 6; total++) {
    for (let below = 0; below <= total; below++) {
      const above = total - below;
      const steps = axes.map((axis) => stepFor(axis, below, above));
      if (steps.some((s) => s === null)) continue;
      // Prefer the split that wastes the least height, counting both axes.
      const score = axes.reduce((product, { min, max }, i) =>
        (max === min ? product : (product * (max - min)) / (steps[i]! * total)), 1);
      if (score > best.score + 1e-9) best = { score, steps: steps as number[], below, above };
    }
  }
  const [left, right] = best.steps.map((step) => ticks(step, best.below, best.above));
  return { left, right };
}

/** formatValue without an empty decimal part: '$50B' instead of '$50.0B'. */
export function formatTick(value: number, unit: Unit, currency?: string): string {
  const text = formatValue(value, unit, currency);
  return unit === 'perShare' ? text : text.replace(/\.0+(?=\D*$)/, '');
}
