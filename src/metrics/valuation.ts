import type { BaseMetricId } from '@/src/contract/ids';
import type { ValuationMetric } from './compute';
import type { PeriodTable } from './derive';

const QUARTERS = 4;

/** Multiples at the current price on the last four quarters. Null on losses, negative cash flow, a missing quarter or a possible split. */
export function computeValuation(quarterly: PeriodTable, price: number | null): Record<ValuationMetric, number | null> {
  if (price === null || quarterly.periods.length < QUARTERS) return { pe: null, ps: null, pfcf: null };

  const lastYear = (metric: BaseMetricId) =>
    (quarterly.values[metric] ?? [null]).slice(-QUARTERS).map((cell) => cell?.value ?? null);
  const sum = (metric: BaseMetricId) =>
    lastYear(metric).reduce((total, v) => (total === null || v === null ? null : total + v), 0);

  const shares = lastYear('sharesDiluted').findLast((v) => v !== null) ?? null;
  const marketCap = shares === null ? null : price * shares;
  const operatingCashFlow = sum('operatingCashFlow');
  const capex = sum('capex');
  // EPS of quarters on different share bases cannot be added up.
  const changesBasis = quarterly.values.sharesDiluted?.slice(1 - QUARTERS).some((cell) => cell?.flags.includes('possibleSplit'));
  const multiple = (amount: number | null, by: number | null) =>
    amount === null || by === null || by <= 0 ? null : amount / by;
  return {
    pe: changesBasis ? null : multiple(price, sum('epsDiluted')),
    ps: multiple(marketCap, sum('revenue')),
    pfcf: multiple(marketCap, operatingCashFlow === null || capex === null ? null : operatingCashFlow - capex),
  };
}
