import { BASE_METRICS, type BaseMetricId } from '@/src/contract/ids';
import type { RawFact } from '../types';
import { CONTINUING_CONCEPTS, SEC_CONCEPTS, totalDebt } from './concepts';
import { findSplits, findUnclearRestatement, type FoundSplit } from './splits';

export interface SecFact { start?: string; end: string; val: number; form: string; filed: string; derived?: true; splitDate?: string }
/** `derived`: found by subtraction. `splitAdjusted`: put on the share basis of a later filing, whose date is then in `filed`.
 * `unclearBasis`: filed before share counts were restated in a way that is not a known split. */
export interface ParsedFact extends RawFact { derived?: true; splitAdjusted?: true; unclearBasis?: true }
type Units = Record<string, SecFact[]>;
type Facts = Record<string, Record<string, { units: Units }>>;

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS_BETWEEN_FILINGS = 200;
const dayAfter = (date: string) => new Date(Date.parse(date) + DAY_MS).toISOString().slice(0, 10);
const periodKey = (start: string | undefined, end: string) => `${start ?? ''}|${end}`;

function unitsOf(facts: Facts, concept: string): Units {
  const [taxonomy, name] = concept.includes(':') ? concept.split(':') : ['us-gaap', concept];
  return facts[taxonomy]?.[name]?.units ?? {};
}

/** The usable facts of a concept in one unit. Proxy statements are left out: their pay tables use other figures. */
const factsOf = (facts: Facts, concept: string, unit: string): SecFact[] =>
  (unitsOf(facts, concept)[unit] ?? []).filter((f) => Number.isFinite(f.val) && !/^(DEF|PRE)/.test(f.form));

/** Puts per-share figures and share counts from before a split on the latest share basis. */
function onLatestBasis(list: SecFact[], splits: FoundSplit[], isPerShare: boolean): SecFact[] {
  return list.map((fact) => {
    const later = splits.filter((s) => fact.filed < s.date);
    if (later.length === 0) return fact;
    const ratio = later.reduce((product, s) => product * s.ratio, 1);
    return { ...fact, val: isPerShare ? fact.val / ratio : fact.val * ratio, splitDate: later.map((s) => s.date).sort().at(-1) };
  });
}

/**
 * The one currency used for the whole company, so that no chart mixes two: the currency of the latest
 * revenue. Where that exists in two currencies, the one with more facts; the other is a translation.
 */
function reportingCurrency(facts: Facts): string | null {
  const find = (metrics: readonly BaseMetricId[]): string | null => {
    const found = new Map<string, { count: number; latest: string }>();
    for (const concept of metrics.flatMap((m) => SEC_CONCEPTS[m])) {
      for (const [unit, list] of Object.entries(unitsOf(facts, concept))) {
        if (!/^[A-Z]{3}$/.test(unit)) continue;
        const entry = found.get(unit) ?? { count: 0, latest: '' };
        entry.count += list.length;
        for (const { end } of list) if (end > entry.latest) entry.latest = end;
        found.set(unit, entry);
      }
    }
    const ranked = [...found].sort(([, a], [, b]) => b.latest.localeCompare(a.latest) || b.count - a.count);
    return ranked[0]?.[0] ?? null;
  };
  return find(['revenue']) ?? find(BASE_METRICS);
}

/** Whether the company files 20-F or 40-F instead of 10-K and 10-Q. */
function isForeignFiler(facts: Facts): boolean {
  const forms = Object.values(SEC_CONCEPTS).flat().flatMap((c) => Object.values(unitsOf(facts, c)).flat().map((f) => f.form));
  return forms.some((form) => /^(20|40)-F/.test(form)) && !forms.some((form) => /^10-[KQ]/.test(form));
}

/** One fact per period: the latest filed, and among those of one filing date the largest. */
function latestFiled(list: SecFact[]): Map<string, SecFact> {
  const result = new Map<string, SecFact>();
  for (const fact of list) {
    const key = periodKey(fact.start, fact.end);
    const known = result.get(key);
    if (!known || fact.filed > known.filed || (fact.filed === known.filed && fact.val > known.val)) result.set(key, fact);
  }
  return result;
}

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY_MS;

/**
 * Single quarters as the difference of two totals from the start of the year. Later filings restate one total
 * before the other, and the whole restatement would end up in the quarter. So this pairs totals as they stood at
 * the same time: the shorter one from the filing just before the longer one.
 */
function deriveQuarters(list: SecFact[]): SecFact[] {
  const byStart = new Map<string, SecFact[]>();
  for (const fact of list) {
    if (fact.start !== undefined) byStart.set(fact.start, [...(byStart.get(fact.start) ?? []), fact]);
  }
  const result = new Map<string, SecFact>();
  for (const totals of byStart.values()) {
    const newestFirst = [...totals].sort((a, b) => b.filed.localeCompare(a.filed));
    for (const longer of newestFirst) {
      if (result.has(longer.end)) continue;
      const shorter = newestFirst.find((f) => {
        const quarter = daysBetween(f.end, longer.end);
        return quarter >= 75 && quarter <= 120 && f.filed <= longer.filed;
      });
      if (!shorter || daysBetween(shorter.filed, longer.filed) > MAX_DAYS_BETWEEN_FILINGS) continue;
      result.set(longer.end, { ...longer, start: dayAfter(shorter.end), val: longer.val - shorter.val, derived: true });
    }
  }
  return [...result.values()];
}

/** Drops a "quarter" that has the exact figure of the whole year ending on the same day: a year with a wrong start date. */
function withoutMisdatedYears(byConcept: SecFact[][]): SecFact[][] {
  const days = (f: SecFact) => (f.start === undefined ? 0 : daysBetween(f.start, f.end));
  const years = new Set(byConcept.flat().filter((f) => days(f) > 300 && f.val !== 0).map((f) => `${f.end}|${f.val}`));
  return byConcept.map((list) => list.filter((f) => !(days(f) > 0 && days(f) < 125 && years.has(`${f.end}|${f.val}`))));
}

/** The best concept wins, for each period. A quarter it gives by subtraction also counts, so that one year does not mix concepts. */
function firstAvailable(byConcept: SecFact[][], isAdditive: boolean): SecFact[] {
  const chosen = new Map<string, SecFact>();
  for (const list of byConcept) {
    const reported = latestFiled(list);
    const derived = isAdditive ? deriveQuarters(list).map((f) => [periodKey(f.start, f.end), f] as const) : [];
    for (const [key, fact] of [...reported, ...derived]) if (!chosen.has(key)) chosen.set(key, fact);
  }
  return [...chosen.values()];
}

function sumDebt(concepts: string[], byConcept: Map<string, SecFact>[]): SecFact[] {
  const dates = new Set(byConcept.flatMap((facts) => [...facts.keys()]));
  return [...dates].flatMap((date) => {
    const value = totalDebt((name) => byConcept[concepts.indexOf(name)].get(date)?.val ?? null);
    if (value === null) return [];
    const latest = byConcept.flatMap((facts) => facts.get(date) ?? []).reduce((a, b) => (b.filed > a.filed ? b : a));
    return [{ ...latest, val: value }];
  });
}

export function parseCompanyFacts(json: unknown): ParsedFact[] {
  const facts = (json as { facts?: Facts } | null)?.facts ?? {};
  const currency = reportingCurrency(facts);
  const isForeign = isForeignFiler(facts);
  const mainConcept = (metric: BaseMetricId, unit: string) =>
    SEC_CONCEPTS[metric].map((concept) => factsOf(facts, concept, unit)).find((list) => list.length > 0) ?? [];
  const shareCounts = mainConcept('sharesDiluted', 'shares');
  const splits = findSplits(shareCounts, mainConcept('epsDiluted', `${currency}/shares`));
  const restatedOn = findUnclearRestatement(onLatestBasis(shareCounts, splits, false));

  return BASE_METRICS.flatMap((metric): ParsedFact[] => {
    const unit = metric === 'sharesDiluted' ? 'shares' : metric === 'epsDiluted' ? `${currency}/shares` : currency;
    if (unit === null) return [];
    const continuing = isForeign ? CONTINUING_CONCEPTS[metric] : undefined;
    const concepts = continuing ? [continuing, ...SEC_CONCEPTS[metric]] : SEC_CONCEPTS[metric];
    let byConcept = concepts.map((concept) => factsOf(facts, concept, unit));
    if (metric === 'sharesDiluted' || metric === 'epsDiluted') {
      byConcept = byConcept.map((list) => onLatestBasis(list, splits, metric === 'epsDiluted'));
    }
    if (currency === unit) byConcept = withoutMisdatedYears(byConcept);
    const chosen = metric === 'totalDebt'
      ? sumDebt(concepts, byConcept.map(latestFiled))
      : firstAvailable(byConcept, metric !== 'sharesDiluted'); // an average is not a sum
    return chosen.map((fact) => ({
      metric,
      start: fact.start ?? null,
      end: fact.end,
      value: metric === 'capex' ? Math.abs(fact.val) : fact.val,
      currency: metric === 'sharesDiluted' ? null : currency,
      form: fact.form,
      filed: fact.splitDate ?? fact.filed,
      source: 'sec',
      ...(fact.derived && { derived: true }),
      ...(fact.splitDate && { splitAdjusted: true }),
      ...(metric === 'sharesDiluted' && restatedOn !== null && fact.filed < restatedOn && { unclearBasis: true }),
    }));
  });
}
