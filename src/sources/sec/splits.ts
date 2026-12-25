import type { SecFact } from './parse';

/** A stock split seen in the filings. `date` is the first filing on the new share basis. */
export interface FoundSplit { date: string; ratio: number }

const MAX_RATIO = 50;
const TOLERANCE = 0.01;
const isClose = (a: number, b: number) => Math.abs(a / b - 1) <= TOLERANCE;

function splitRatio(before: number, after: number): number | null {
  const larger = Math.max(before, after) / Math.min(before, after);
  const whole = isClose(larger, 1.5) ? 1.5 : Math.round(larger);
  if (whole < 1.5 || whole > MAX_RATIO || !isClose(larger, whole)) return null;
  return after > before ? whole : 1 / whole;
}

interface Restatement { from: string; to: string; ratio: number }

function restatements(list: SecFact[], ratioOf: (before: number, after: number) => number | null): Restatement[] {
  const byPeriod = new Map<string, SecFact[]>();
  for (const fact of list) {
    const key = `${fact.start}|${fact.end}`;
    byPeriod.set(key, [...(byPeriod.get(key) ?? []), fact]);
  }
  return [...byPeriod.values()].flatMap((versions) => {
    versions.sort((a, b) => a.filed.localeCompare(b.filed));
    return versions.slice(1).flatMap((after, i) => {
      const before = versions[i];
      const ratio = before.val * after.val > 0 ? ratioOf(Math.abs(before.val), Math.abs(after.val)) : null;
      return ratio === null ? [] : [{ from: before.filed, to: after.filed, ratio }];
    });
  });
}

const MIN_UNKNOWN_CHANGE = 1.4;

/**
 * The first filing after the latest restatement of share counts by more than 40% that is not one of the splits found,
 * such as a reverse split of 1 for 100. Takes share counts that are already on the basis of the splits found.
 */
export function findUnclearRestatement(shareCounts: SecFact[]): string | null {
  const isUnclear = (before: number, after: number) => (Math.max(before / after, after / before) > MIN_UNKNOWN_CHANGE ? after / before : null);
  return restatements(shareCounts, isUnclear).map(({ to }) => to).sort().at(-1) ?? null;
}

/** EPS is rounded to cents, so only figures large enough to show the ratio count. */
const epsRatio = (before: number, after: number) => (Math.min(before, after) < 0.5 ? null : splitRatio(after, before));

/**
 * After a split, a company restates earlier periods. The same period filed twice, with share counts that differ
 * by a whole ratio, therefore shows both the split and the share basis of each filing. EPS shows it too, but it
 * can also be restated for other reasons, so there it takes two periods with the same ratio.
 */
export function findSplits(shareCounts: SecFact[], eps: SecFact[]): FoundSplit[] {
  const fromEps = restatements(eps, epsRatio);
  const found = [...restatements(shareCounts, splitRatio),
    ...fromEps.filter((r) => fromEps.filter((other) => other.ratio === r.ratio).length > 1)];

  const splits: FoundSplit[] = [];
  for (const { from, to, ratio } of found.sort((a, b) => a.to.localeCompare(b.to))) {
    if (!splits.some((s) => from < s.date && s.date <= to)) splits.push({ date: to, ratio });
  }
  return splits;
}
