import type { MetricId } from '@/src/contract/ids';
import type { CompanyPageData } from '@/src/contract/types';
import { isOutdated } from '@/src/metrics/periods';

// What counts as strong. Percentages are fractions.
const MIN_GROWTH = 0.10;           // revenue against the same quarter a year earlier
export const GOOD_MARGIN = 0.20;          // operating profit out of revenue, over twelve months
export const FAIR_MARGIN = 0.10;          // enough when it is also improving
const MAX_YEARS_OF_DEBT = 3;       // free cash flow needed to repay the debt that cash does not cover

// What is said about a company.
const MARGIN_MOVED = 0.02;         // against the twelve months before
const GROWTH_SLOWER = 0.10;        // against the growth of a year earlier

/** Money that moves through a bank or a broker is not free cash, and its deposits and loans are its business. */
const NOT_FOR_FINANCIALS: readonly Check[] = ['cashFlow', 'debt'];

const TREND_PERIODS = 12;

export const CHECKS = ['growth', 'margin', 'cashFlow', 'debt'] as const;
export type Check = typeof CHECKS[number];
/** How a check ended. notApplicable: the figure does not fit this kind of company. */
export type CheckResult = 'passed' | 'failed' | 'missing' | 'notApplicable';
/** What is weaker in a company that is on the list all the same. */
export type Concern = 'growsSlower' | 'marginDown' | 'cashFlowTurned';
/** Why a company is not on the list: a check that it failed, or a figure that is missing or too old to check. */
export type Obstacle = { kind: 'failed' | 'missing'; check: Check } | { kind: 'outdated' };

export interface Strength {
  period: string;                        // the latest one, 'Q3 FY27'
  revenueTrend: (number | null)[];       // oldest first
  growth: number | null;
  /** Operating margin of the last twelve months, or the net margin of a company that reports no operating profit. */
  margin: { metric: 'operatingMargin' | 'netMargin'; value: number | null };
  freeCashFlow: number | null;           // of the last twelve months
  cash: number | null;                   // the latest known
  netCash: number | null;                // cash minus debt; null when no debt is reported
  currency: string;                      // of the two amounts
  checks: Record<Check, CheckResult>;    // of the latest figures, also when they are outdated
  concerns: Concern[];
  obstacles: Obstacle[];                 // none for a strong company
}

const sum = (values: (number | null)[]) =>
  (values.length > 0 && values.every((v) => v !== null) ? values.reduce<number>((total, v) => total + v!, 0) : null);

/** Checks the figures of a company page, or null for a company without any. */
export function assessStrength(page: CompanyPageData, now: Date): Strength | null {
  const isQuarterly = page.quarterly.periods.length > 0;
  const view = isQuarterly ? page.quarterly : page.annual;
  const latest = view.periods.at(-1);
  if (!latest) return null;
  const year = isQuarterly ? 4 : 1;      // periods in twelve months

  const series = (metric: MetricId) =>
    view.cards.flatMap((card) => card.series).find((s) => s.metric === metric)?.points.map((p) => p.value) ?? [];
  const revenue = series('revenue');
  /** Twelve months, `ago` years back. */
  const months = (values: (number | null)[], ago = 0) => {
    const end = values.length - ago * year;
    return end >= year ? values.slice(end - year, end) : [];
  };
  /** A share of revenue over twelve months, in which a quarter with more revenue weighs more. */
  const share = (values: (number | null)[], ago = 0) => {
    const total = sum(months(revenue, ago));
    const amount = sum(months(values.map((v, i) => (v === null || revenue[i] === null ? null : v * revenue[i])), ago));
    return total && amount !== null ? amount / total : null;
  };
  /** Some companies give their debt only once or twice a year. */
  const lastKnown = (values: (number | null)[]) => months(values).findLast((v) => v !== null) ?? null;

  const growths = series('revenueGrowthYoY');
  const growth = growths.at(-1) ?? null;
  const growthBefore = growths.at(-1 - year) ?? null;
  const metric = share(series('operatingMargin')) === null ? 'netMargin' : 'operatingMargin';
  const margin = share(series(metric));
  const marginBefore = share(series(metric), 1);
  const cashFlows = series('freeCashFlow');
  const freeCashFlow = sum(months(cashFlows));
  const cash = lastKnown(series('cashAndInvestments'));
  const debt = lastKnown(series('totalDebt'));
  const netCash = cash === null || debt === null ? null : cash - debt;

  const improved = margin !== null && marginBefore !== null && margin - marginBefore >= MARGIN_MOVED;
  const passes: Record<Check, boolean | null> = {
    growth: growth === null ? null : growth >= MIN_GROWTH,
    margin: margin === null ? null : margin >= GOOD_MARGIN || (margin >= FAIR_MARGIN && improved),
    cashFlow: freeCashFlow === null ? null : freeCashFlow > 0,
    // A company that reports no debt is not held back by it.
    debt: debt === null ? true : netCash === null ? null : netCash >= 0 || (freeCashFlow === null || freeCashFlow <= 0 ? null : -netCash <= MAX_YEARS_OF_DEBT * freeCashFlow),
  };
  const resultOf = (check: Check): CheckResult => {
    if (page.company.isFinancial && NOT_FOR_FINANCIALS.includes(check)) return 'notApplicable';
    return passes[check] === null ? 'missing' : passes[check] ? 'passed' : 'failed';
  };
  const checks = Object.fromEntries(CHECKS.map((check) => [check, resultOf(check)])) as Record<Check, CheckResult>;
  const obstacles: Obstacle[] = isOutdated(latest, now) ? [{ kind: 'outdated' }]
    : CHECKS.flatMap((check): Obstacle[] => {
      const result = checks[check];
      if (result === 'passed' || result === 'notApplicable') return [];
      // Without free cash flow there is nothing to measure the debt against, and that is said already.
      if (check === 'debt' && result === 'missing') return [];
      return [{ kind: result, check }];
    });

  const acceleration = growth === null || growthBefore === null ? 0 : growth - growthBefore;
  const concerns: Concern[] = [];
  if (acceleration <= -GROWTH_SLOWER) concerns.push('growsSlower');
  if (margin !== null && marginBefore !== null && margin - marginBefore <= -MARGIN_MOVED) concerns.push('marginDown');
  if (isQuarterly && (cashFlows.at(-1) ?? 0) < 0) concerns.push('cashFlowTurned');

  return {
    period: latest.label, revenueTrend: revenue.slice(-TREND_PERIODS),
    growth, margin: { metric, value: margin }, freeCashFlow, cash, netCash, currency: page.company.currency, checks,
    concerns: obstacles.length === 0 ? concerns : [], obstacles,
  };
}
