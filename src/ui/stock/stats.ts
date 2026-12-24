import type { MetricId } from '@/src/contract/ids';
import type { Period, Series } from '@/src/contract/types';
import { indexBefore, lastReportedIndex } from '@/src/explain/sentences';

/** Amounts that add up over time. A balance, a share count or a percentage does not. */
const FLOWS: MetricId[] = ['revenue', 'netIncome', 'freeCashFlow', 'capex', 'rnd', 'sbc'];

export interface Stat { id: 'latest' | 'yearEarlier' | 'previousYear' | 'highest' | 'lowest' | 'lastFour'; value: number; period: string | null; }

/** A few figures that put the latest one in context, from the periods the chart shows. */
export function keyFigures(series: Series, periods: Period[], count: number): Stat[] {
  const last = lastReportedIndex(series);
  if (last < 0) return [];
  const isAnnual = periods[last].fiscalQuarter === null;
  const at = (index: number): { value: number; period: string } | null => {
    const value = series.points[index]?.value;
    return value === null || value === undefined ? null : { value, period: periods[index].label };
  };
  const first = Math.max(0, periods.length - count);
  const inRange = periods.map((_, i) => i).filter((i) => i >= first).flatMap((i) => at(i) ?? []);
  const before = at(indexBefore(periods, last, isAnnual ? 1 : 4));
  const fourQuarters = [0, 1, 2, 3].map((steps) => at(indexBefore(periods, last, steps)));
  const stats: (Stat | null)[] = [
    { id: 'latest', ...at(last)! },
    before && { id: isAnnual ? 'previousYear' : 'yearEarlier', ...before },
    inRange.length > 1 ? { id: 'highest', ...inRange.reduce((a, b) => (b.value > a.value ? b : a)) } : null,
    inRange.length > 1 ? { id: 'lowest', ...inRange.reduce((a, b) => (b.value < a.value ? b : a)) } : null,
    !isAnnual && FLOWS.includes(series.metric) && fourQuarters.every((p) => p !== null)
      ? { id: 'lastFour', value: fourQuarters.reduce((sum, p) => sum + p!.value, 0), period: null }
      : null,
  ];
  return stats.filter((stat) => stat !== null);
}
