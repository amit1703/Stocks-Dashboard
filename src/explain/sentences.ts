import type { CardData, Period, Series } from '@/src/contract/types';
import type { MetricId } from '@/src/contract/ids';
import type { Lang } from '@/src/i18n/lang';
import { PHRASES, type Direction, type Pace, type View } from './phrases';

const STREAK = 8;
const FLAT = 0.005;                     // a smaller change of an amount reads as flat
const FLAT_POINTS = { least: 0.001, most: 0.01 }; // and of a percentage: a tenth of it, within these limits
const SAME_PACE = 0.01;                 // growth rates this close to each other read as equal
const SMALL_PART = 0.1;                 // and so do those that differ by less than this part of the larger one
const EVEN = 0.05;                      // cash and debt this close to each other read as equal

export function lastReportedIndex(series: Series): number {
  return series.points.findLastIndex((p) => p.value !== null);
}

/** Index of the period `steps` before `from`, or -1 when it is absent. Array position alone would hide a gap. */
export function indexBefore(periods: Period[], from: number, steps: number): number {
  const position = (p: Period) => p.fiscalYear * (p.fiscalQuarter ? 4 : 1) + (p.fiscalQuarter ?? 0);
  return periods.findIndex((p) => position(p) === position(periods[from]) - steps);
}

const directionOf = (change: number | null, flat: number): Direction | null =>
  (change === null ? null : Math.abs(change) < flat ? 'flat' : change > 0 ? 'up' : 'down');

/** The smallest change of a series that counts as a move. */
const flatFor = ({ changeUnit }: Series, value: number): number => (changeUnit === 'pct' ? FLAT
  : Math.max(FLAT_POINTS.least, Math.min(FLAT_POINTS.most, Math.abs(value) * SMALL_PART)));

const isSamePace = (a: number, b: number): boolean =>
  Math.abs(a - b) <= Math.max(SAME_PACE, Math.max(Math.abs(a), Math.abs(b)) * SMALL_PART);

/** Whether the change of the last year may come from a stock split that the figures are not adjusted for. */
function mayBeSplit({ points }: Series, last: number, view: View): boolean {
  return points.slice(Math.max(0, last - (view === 'annual' ? 1 : 4) + 1), last + 1).some((p) => p.flags?.includes('possibleSplit'));
}

/** One sentence, without figures, on where the latest reported period stands. Null when there is nothing to compare with. */
export function describeMove(series: Series, periods: Period[], view: View, lang: Lang = 'en'): string | null {
  const last = lastReportedIndex(series);
  if (last < 0 || series.unit === 'ratio') return null;
  const phrases = PHRASES[lang];
  if (mayBeSplit(series, last, view)) return phrases.possibleSplit;

  const { metric, points } = series;
  const { value, yoy, qoq } = points[last];
  if (metric === 'netIncome' || metric === 'freeCashFlow') {
    const yearAgo = points[indexBefore(periods, last, view === 'annual' ? 1 : 4)]?.value ?? null;
    if (value! < 0) {
      // Against a year with a profit there is no loss to compare with.
      return phrases.negative(metric, yearAgo === null || yearAgo >= 0 ? null : directionOf(value! / yearAgo - 1, FLAT), view);
    }
    if (yearAgo !== null && yearAgo < 0) return phrases.turnedPositive(metric, view);
  }
  const flat = flatFor(series, value!);
  const sinceYear = directionOf(yoy, flat);
  const sinceQuarter = view === 'annual' ? null : directionOf(qoq, flat);
  return sinceYear === null && sinceQuarter === null ? null : phrases.moved(metric, sinceYear, sinceQuarter, view);
}

/** In how many of the last eight quarters the figure grew, when all eight can be compared with the year before. */
export function describeStreak(series: Series, periods: Period[], view: View, lang: Lang = 'en'): string | null {
  const last = lastReportedIndex(series);
  if (last < 0 || view === 'annual' || series.unit === 'percent' || series.unit === 'ratio') return null;
  const recent = Array.from({ length: STREAK }, (_, i) => series.points[indexBefore(periods, last, i)])
    .filter((p) => p && p.yoy !== null && !p.flags?.includes('possibleSplit'));
  return recent.length < STREAK ? null
    : PHRASES[lang].streak(series.metric, recent.filter((p) => p.yoy! >= FLAT).length);
}

/** The latest values of two series of a card, when both have one for the same period. */
function latestPair(card: CardData, a: MetricId, b: MetricId): [number, number] | null {
  const [first, second] = [a, b].map((metric) => card.series.find((s) => s.metric === metric));
  const last = first ? lastReportedIndex(first) : -1;
  const values = [first?.points[last]?.value, second?.points[last]?.value];
  return values.every((v) => v !== null && v !== undefined) ? values as [number, number] : null;
}

export function describeCashAgainstDebt(card: CardData, lang: Lang = 'en'): string | null {
  const pair = latestPair(card, 'cashAndInvestments', 'totalDebt');
  if (!pair) return null;
  const [cash, debt] = pair;
  const even = Math.abs(cash - debt) <= Math.max(cash, debt) * EVEN;
  return PHRASES[lang].cashAgainstDebt[even ? 'even' : cash > debt ? 'more' : 'less'];
}

/** Only while the inventory grows: a shrinking one is described by its own move. */
export function describeInventoryAgainstRevenue(card: CardData, lang: Lang = 'en'): string | null {
  const pair = latestPair(card, 'inventoryGrowthYoY', 'revenueGrowthYoY');
  if (!pair || pair[0] <= 0) return null;
  if (isSamePace(pair[0], pair[1])) return PHRASES[lang].inventoryAgainstRevenue.same;
  if (pair[0] < pair[1]) return PHRASES[lang].inventoryAgainstRevenue.slower;
  return pair[1] > 0 ? PHRASES[lang].inventoryAgainstRevenue.faster : null; // revenue is not growing at all
}

function paceOf(latest: number, previous: number): Pace {
  const difference = latest - previous;
  if (isSamePace(latest, previous)) return latest < 0 ? 'declineSteady' : 'steady';
  if (latest < 0) {
    if (previous >= 0) return 'startedToShrink';
    return difference > 0 ? 'declineEasing' : 'declineSteeper';
  }
  if (previous < 0) return 'growingAgain';
  return difference > 0 ? 'faster' : 'slower';
}

/** Compares the latest year-over-year revenue growth with that of the period before it. */
export function describePace(latest: number | null, previous: number | null, lang: Lang = 'en'): string | null {
  return latest === null || previous === null ? null : PHRASES[lang].pace[paceOf(latest, previous)];
}
