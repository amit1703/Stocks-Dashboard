import { BASE_METRICS, type BaseMetricId } from '@/src/contract/ids';
import type { Period, PointFlag, SourceId } from '@/src/contract/types';
import type { RawFact } from '@/src/sources/types';
import { addDays, daysBetween, fiscalPosition, makePeriod, spanOf, type Quarter, type Span } from './periods';

export interface PeriodValue { value: number; source: SourceId; flags: PointFlag[]; unclearBasis?: boolean; }
export interface PeriodTable { periods: Period[]; values: Partial<Record<BaseMetricId, (PeriodValue | null)[]>>; }
/** A source can mark a value that it adjusted for a split, derived by subtraction, or that may be on an older share basis. */
export type MetricFact = RawFact & { splitAdjusted?: boolean; derived?: boolean; unclearBasis?: boolean };

// One year more than the page shows, so that the oldest shown period still has a year-over-year change.
const QUARTERS_KEPT = 24;
const YEARS_KEPT = 6;

const POINT_IN_TIME: readonly BaseMetricId[] = ['cash', 'shortTermInvestments', 'totalDebt', 'inventory', 'backlog'];
const MAX_DAYS_FROM_PERIOD_END = 3;

interface Cell extends PeriodValue { start: string; end: string }
/** Position of a period on a continuous scale: quarters, or years. */
type Column = Map<number, Cell>;

const quarterIndex = (fiscalYear: number, quarter: number) => fiscalYear * 4 + quarter - 1;

function toCell(fact: MetricFact): Cell {
  const flags: PointFlag[] = [];
  if (fact.derived) flags.push('derived');
  if (fact.splitAdjusted) flags.push('splitAdjusted');
  return { value: fact.value, source: fact.source, flags, start: fact.start!, end: fact.end, ...(fact.unclearBasis && { unclearBasis: true }) };
}

function subtract(total: Cell, part: Cell): Cell {
  const flags: PointFlag[] = ['derived'];
  if ([...total.flags, ...part.flags].includes('splitAdjusted')) flags.push('splitAdjusted');
  return { value: total.value - part.value, source: total.source, flags, start: addDays(part.end, 1), end: total.end };
}

const add = (a: Cell, b: Cell): Cell =>
  ({ ...a, value: a.value + b.value, end: b.end, flags: [...new Set([...a.flags, ...b.flags])] });

/** The reported values of one metric by fiscal year: single quarters, and totals from the start of the year. */
interface FiscalYearFacts { quarters: Partial<Record<Quarter, Cell>>; yearToDate: Partial<Record<Span, Cell>> }

function byFiscalYear(facts: MetricFact[], fyEndMonth: number): Map<number, FiscalYearFacts> {
  const years = new Map<number, FiscalYearFacts>();
  for (const fact of facts) {
    const span = spanOf(fact);
    if (span === null) continue;
    const { fiscalYear, quarter } = fiscalPosition(fact.end, fyEndMonth);
    if (span !== 1 && span !== quarter) continue; // not from the start of the year, such as trailing twelve months
    const year = years.get(fiscalYear) ?? { quarters: {}, yearToDate: {} };
    years.set(fiscalYear, year);
    if (span === 1 && !(fact.derived && year.quarters[quarter])) year.quarters[quarter] = toCell(fact);
    if (span === quarter && !(fact.derived && year.yearToDate[span])) year.yearToDate[span] = toCell(fact);
  }
  return years;
}

function singleQuarters(metric: BaseMetricId, { quarters, yearToDate }: FiscalYearFacts): Partial<Record<Quarter, Cell>> {
  const result: Partial<Record<Quarter, Cell>> = {};
  let sum: Cell | undefined; // of the quarters before this one, undefined once one is missing
  for (const quarter of [1, 2, 3, 4] as const) {
    const total = yearToDate[quarter];
    const previous = quarter === 1 ? undefined : yearToDate[(quarter - 1) as Quarter];
    // Per-share figures of a longer period are not exact sums, so EPS is taken from the single quarters.
    const before = metric === 'epsDiluted' ? sum : previous ?? sum;
    const cell = quarters[quarter] ?? (total && before && subtract(total, before));
    if (cell) result[quarter] = cell;
    sum = cell && (quarter === 1 ? cell : sum && add(sum, cell));
  }
  return result;
}

const MAX_STEADY_CHANGE = 1.1;
const MAX_QUARTER_CHANGE = 1.4;
const spread = (values: number[]) => Math.max(...values) / Math.min(...values);

/** The average share count of the year, or an estimate where the count changed a lot, as in the year of an IPO. */
function fourthQuarterShares(quarters: FiscalYearFacts['quarters'], year: Cell): Cell | undefined {
  const cell: Cell = { ...year, flags: [...new Set<PointFlag>(['derived', ...year.flags])] };
  const [q1, q2, q3] = [quarters[1], quarters[2], quarters[3]];
  if (!q1 || !q2 || !q3 || spread([q1.value, q2.value, q3.value, year.value]) <= MAX_STEADY_CHANGE) return cell;
  const estimate = 4 * year.value - q1.value - q2.value - q3.value;
  return estimate > 0 && spread([estimate, q3.value]) <= MAX_QUARTER_CHANGE ? { ...cell, value: estimate } : undefined;
}

/**
 * EPS of a year minus its first quarters only works for a steady share count. Where it was not steady, fourth
 * quarter EPS is net income divided by the estimated share count, and is left out where there is no estimate.
 */
function fixFourthQuarterEps(quarterly: Map<BaseMetricId, Column>, annual: Map<BaseMetricId, Column>): void {
  const eps = quarterly.get('epsDiluted')!;
  const shares = quarterly.get('sharesDiluted')!;
  for (const [index, cell] of eps) {
    if (index % 4 !== 3 || !cell.flags.includes('derived')) continue;
    const average = annual.get('sharesDiluted')?.get(Math.floor(index / 4));
    const fourth = shares.get(index);
    if (!average || fourth?.value === average.value) continue;
    const netIncome = quarterly.get('netIncome')?.get(index);
    if (fourth && netIncome) eps.set(index, { ...cell, value: netIncome.value / fourth.value });
    else eps.delete(index);
  }
}

function flowColumns(metric: BaseMetricId, facts: MetricFact[], fyEndMonth: number): { quarterly: Column; annual: Column } {
  const quarterly: Column = new Map();
  const annual: Column = new Map();
  for (const [fiscalYear, reported] of byFiscalYear(facts, fyEndMonth)) {
    const year = reported.yearToDate[4];
    if (year) annual.set(fiscalYear, year);
    if (metric === 'sharesDiluted') {
      const quarters = { ...reported.quarters };
      if (!quarters[4] && year) quarters[4] = fourthQuarterShares(quarters, year);
      for (const quarter of [1, 2, 3, 4] as const) {
        if (quarters[quarter]) quarterly.set(quarterIndex(fiscalYear, quarter), quarters[quarter]);
      }
    } else {
      for (const [quarter, cell] of Object.entries(singleQuarters(metric, reported))) {
        quarterly.set(quarterIndex(fiscalYear, Number(quarter)), cell);
      }
    }
  }
  return { quarterly, annual };
}

/** Consecutive periods from the first to the last that has a flow figure. A missing one is kept, and stays empty. */
function listPeriods(columns: Map<BaseMetricId, Column>, kept: number): { index: number; start: string; end: string }[] {
  const dates = new Map<number, { start: string; end: string }>();
  for (const [metric, column] of columns) {
    if (metric === 'sharesDiluted') continue; // its fourth quarter exists even where no quarters are reported
    for (const [index, { start, end }] of column) if (!dates.has(index)) dates.set(index, { start, end });
  }
  const known = [...dates.keys()].sort((a, b) => a - b).slice(-kept);
  const result: { index: number; start: string; end: string }[] = [];
  for (const index of known) {
    const next = dates.get(index)!;
    const last = result.at(-1);
    if (last && index > last.index + 1) {
      const count = index - last.index - 1;
      const days = daysBetween(last.end, next.start) - 1;
      const boundary = (i: number) => addDays(last.end, Math.round((days * i) / count));
      for (let i = 0; i < count; i++) {
        result.push({ index: last.index + 1 + i, start: addDays(boundary(i), 1), end: boundary(i + 1) });
      }
    }
    result.push({ index, ...next });
  }
  return result.slice(-kept);
}

function buildTable(facts: Map<BaseMetricId, MetricFact[]>, columns: Map<BaseMetricId, Column>, fyEndMonth: number,
  isAnnual: boolean): PeriodTable {
  const periods = listPeriods(columns, isAnnual ? YEARS_KEPT : QUARTERS_KEPT);
  const values: PeriodTable['values'] = {};

  for (const metric of BASE_METRICS) {
    const row = periods.map(({ index, end }): PeriodValue | null => {
      let cell: PeriodValue | undefined;
      if (POINT_IN_TIME.includes(metric)) {
        const distance = (f: MetricFact) => Math.abs(daysBetween(f.end, end));
        const nearest = (facts.get(metric) ?? []).filter((f) => f.start === null && distance(f) <= MAX_DAYS_FROM_PERIOD_END)
          .sort((a, b) => distance(a) - distance(b))[0];
        cell = nearest && toCell(nearest);
      } else {
        cell = columns.get(metric)?.get(index);
      }
      return cell ? { value: cell.value, source: cell.source, flags: cell.flags, ...(cell.unclearBasis && { unclearBasis: true }) } : null;
    });
    if (row.some((v) => v !== null)) values[metric] = row;
  }
  return {
    periods: periods.map(({ index, start, end }) => makePeriod(start, end, fyEndMonth, isAnnual ? null : ((index % 4) + 1) as Quarter)),
    values,
  };
}

/** Single-quarter and annual figures, oldest first. A metric without any figure in a table is absent from it. */
export function buildTables(facts: MetricFact[], fyEndMonth: number): { quarterly: PeriodTable; annual: PeriodTable } {
  const byMetric = new Map<BaseMetricId, MetricFact[]>();
  for (const fact of facts) byMetric.set(fact.metric, [...(byMetric.get(fact.metric) ?? []), fact]);

  const quarterly = new Map<BaseMetricId, Column>();
  const annual = new Map<BaseMetricId, Column>();
  for (const metric of BASE_METRICS) { // revenue first: it sets the dates of a period
    if (POINT_IN_TIME.includes(metric)) continue;
    const columns = flowColumns(metric, byMetric.get(metric) ?? [], fyEndMonth);
    quarterly.set(metric, columns.quarterly);
    annual.set(metric, columns.annual);
  }
  fixFourthQuarterEps(quarterly, annual);
  return {
    quarterly: buildTable(byMetric, quarterly, fyEndMonth, false),
    annual: buildTable(byMetric, annual, fyEndMonth, true),
  };
}
