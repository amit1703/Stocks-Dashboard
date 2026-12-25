import type { RawFact } from '@/src/sources/types';
import type { MetricFact, PeriodTable, PeriodValue } from './derive';

export interface Split { date: string; ratio: number; } // ratio 10 = 10-for-1

/**
 * Puts EPS and share counts on today's share basis. What counts is the filing date, not the period: a filing
 * made after a split restates earlier periods, so those must not be adjusted again. Use it before buildTables,
 * because a derived quarter can combine filings from both sides of a split.
 */
export function adjustFactsForSplits(facts: RawFact[], splits: Split[]): MetricFact[] {
  return facts.map((fact) => {
    if (fact.metric !== 'epsDiluted' && fact.metric !== 'sharesDiluted') return fact;
    const ratio = splits.filter((s) => fact.filed < s.date).reduce((product, s) => product * s.ratio, 1);
    if (ratio === 1) return fact;
    return { ...fact, value: fact.metric === 'epsDiluted' ? fact.value / ratio : fact.value * ratio, splitAdjusted: true };
  });
}

const MAX_CHANGE = 1.4;

/**
 * Flags the periods where the share count jumps by more than 40%, in either direction, and a split may be the reason.
 * After a split a company restates its earlier share counts in its SEC filings. So a jump between two counts from
 * the SEC on the same basis is new shares, as in a listing or a merger. Other sources give no such evidence.
 */
export function flagPossibleSplits(table: PeriodTable): PeriodTable {
  const jumps = new Set<number>();
  let previous: PeriodValue | null = null;
  table.values.sharesDiluted?.forEach((cell, i) => {
    if (!cell || cell.value <= 0) return;
    const isJump = previous !== null && Math.max(cell.value / previous.value, previous.value / cell.value) > MAX_CHANGE;
    const isSameBasis = cell.source === 'sec' && previous?.source === 'sec' && cell.unclearBasis === previous.unclearBasis;
    if (isJump && !isSameBasis) jumps.add(i);
    previous = cell;
  });
  if (jumps.size === 0) return table;

  const flag = (row: (PeriodValue | null)[] | undefined) =>
    row?.map((cell, i) => (cell && jumps.has(i) ? { ...cell, flags: [...cell.flags, 'possibleSplit' as const] } : cell));
  const { sharesDiluted, epsDiluted } = table.values;
  return { ...table, values: { ...table.values, sharesDiluted: flag(sharesDiluted), ...(epsDiluted && { epsDiluted: flag(epsDiluted) }) } };
}
