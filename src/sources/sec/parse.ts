import { BASE_METRICS, type BaseMetricId } from '@/src/contract/ids';
import type { RawFact } from '../types';
import { CONTINUING_CONCEPTS, SEC_CONCEPTS, totalDebt } from './concepts';

interface SecFact { start?: string; end: string; val: number; form: string; filed: string }
type Units = Record<string, SecFact[]>;
type Facts = Record<string, Record<string, { units: Units }>>;

const DAY_MS = 24 * 60 * 60 * 1000;
const dayBefore = (date: string) => new Date(Date.parse(date) - DAY_MS).toISOString().slice(0, 10);
const periodKey = (start: string | undefined, end: string) => `${start ?? ''}|${end}`;

function unitsOf(facts: Facts, concept: string): Units {
  const [taxonomy, name] = concept.includes(':') ? concept.split(':') : ['us-gaap', concept];
  return facts[taxonomy]?.[name]?.units ?? {};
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
    if (!Number.isFinite(fact.val)) continue;
    const key = periodKey(fact.start, fact.end);
    const known = result.get(key);
    if (!known || fact.filed > known.filed || (fact.filed === known.filed && fact.val > known.val)) result.set(key, fact);
  }
  return result;
}

/** Whether `chosen` has the year-to-date totals that give this period by subtraction. */
function isDerivable(fact: SecFact, chosen: SecFact[]): boolean {
  if (fact.start === undefined) return false;
  const before = dayBefore(fact.start);
  return chosen.some((longer) => longer.end === fact.end && longer.start !== undefined && longer.start < fact.start!
    && chosen.some((shorter) => shorter.start === longer.start && shorter.end === before));
}

function firstAvailable(byConcept: Map<string, SecFact>[]): SecFact[] {
  const chosen = new Map<string, SecFact>();
  for (const facts of byConcept) {
    // Concepts of one metric can differ slightly, so do not mix them within a year where one is enough.
    const better = [...chosen.values()];
    for (const [key, fact] of facts) {
      if (!chosen.has(key) && !isDerivable(fact, better)) chosen.set(key, fact);
    }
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

export function parseCompanyFacts(json: unknown): RawFact[] {
  const facts = (json as { facts?: Facts } | null)?.facts ?? {};
  const currency = reportingCurrency(facts);
  const isForeign = isForeignFiler(facts);
  return BASE_METRICS.flatMap((metric): RawFact[] => {
    const unit = metric === 'sharesDiluted' ? 'shares' : metric === 'epsDiluted' ? `${currency}/shares` : currency;
    if (unit === null) return [];
    const continuing = isForeign ? CONTINUING_CONCEPTS[metric] : undefined;
    const concepts = continuing ? [continuing, ...SEC_CONCEPTS[metric]] : SEC_CONCEPTS[metric];
    const byConcept = concepts.map((concept) => latestFiled(unitsOf(facts, concept)[unit] ?? []));
    const chosen = metric === 'totalDebt' ? sumDebt(concepts, byConcept) : firstAvailable(byConcept);
    return chosen.map((fact) => ({
      metric,
      start: fact.start ?? null,
      end: fact.end,
      value: metric === 'capex' ? Math.abs(fact.val) : fact.val,
      currency: metric === 'sharesDiluted' ? null : currency,
      form: fact.form,
      filed: fact.filed,
      source: 'sec',
    }));
  });
}
