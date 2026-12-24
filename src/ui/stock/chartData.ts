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
 * Round tick values that include zero and cover every value, using between `min` and `max` steps.
 * The split above and below zero is the one that wastes the least height.
 */
export function axisTicks(values: (number | null)[], min = 3, max = 6): number[] {
  const range = extent(values);
  let best = { score: -1, step: 1, below: 0, total: min };
  for (let total = min; total <= max; total++) {
    for (let below = 0; below <= total; below++) {
      const step = stepFor(range, below, total - below);
      if (step === null) continue;
      const score = (range.max - range.min) / (step * total);
      if (score > best.score + 1e-9) best = { score, step, below, total };
    }
  }
  return Array.from({ length: best.total + 1 }, (_, i) => Number(((i - best.below) * best.step).toPrecision(12)));
}

const LOWER_SHARE = 0.27;
const GAP_SHARE = 0.09;

/**
 * Puts a second scale in its own strip under the first one, in one plot and with one tooltip.
 * The plot keeps the scale of the upper ticks; `toPlot` moves a value of the lower scale into the strip.
 */
export function stackScales(upper: number[], lower: number[]): { domain: [number, number]; toPlot: (value: number) => number } {
  const [top, bottom] = [upper.at(-1)!, upper[0]];
  const height = (top - bottom) / (1 - LOWER_SHARE - GAP_SHARE);
  const floor = top - height;
  const [low, high] = [lower[0], lower.at(-1)!];
  return {
    domain: [floor, top],
    toPlot: (value) => floor + ((value - low) / (high - low)) * height * LOWER_SHARE,
  };
}

/** formatValue without an empty decimal part: '$50B' instead of '$50.0B'. */
export function formatTick(value: number, unit: Unit, currency?: string): string {
  const text = formatValue(value, unit, currency);
  return unit === 'perShare' ? text : text.replace(/\.0+(?=\D*$)/, '');
}
