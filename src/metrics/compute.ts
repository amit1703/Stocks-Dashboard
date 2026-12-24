import { BASE_METRICS, METRIC_UNITS, type MetricId } from '@/src/contract/ids';
import type { DataPoint, Series } from '@/src/contract/types';
import type { PeriodTable, PeriodValue } from './derive';

export type ValuationMetric = 'pe' | 'ps' | 'pfcf';
type ComputedMetric = Exclude<MetricId, ValuationMetric>;
type Row = (PeriodValue | null)[];
type Values = (number | null)[];

const computed = (value: number): PeriodValue => ({ value, source: 'computed', flags: [] });

function combine(a: Row | null, b: Row | null, f: (x: number, y: number) => number | null): Row | null {
  if (!a || !b) return null;
  return a.map((x, i) => {
    const y = b[i];
    const value = x && y ? f(x.value, y.value) : null;
    return value === null ? null : computed(value);
  });
}

/** Relative change against `back` periods earlier. There is none against a missing, zero or negative figure. */
function growth(values: Values, back: number): Values {
  return values.map((v, i) => {
    const previous = values[i - back] ?? null;
    return v === null || previous === null || previous <= 0 ? null : v / previous - 1;
  });
}

function difference(values: Values, back: number): Values {
  return values.map((v, i) => {
    const previous = values[i - back] ?? null;
    return v === null || previous === null ? null : v - previous;
  });
}

const valuesOf = (row: Row): Values => row.map((cell) => cell?.value ?? null);

function growthRow(row: Row | null, back: number | null): Row | null {
  if (!row) return null;
  if (back === null) return row.map(() => null);
  return growth(valuesOf(row), back).map((v) => (v === null ? null : computed(v)));
}

/** Every series except valuation, for all periods of the table. Null when the company does not report what it needs. */
export function computeSeries(table: PeriodTable, isAnnual: boolean): Record<ComputedMetric, Series | null> {
  const yearBack = isAnnual ? 1 : 4;
  const base = Object.fromEntries(BASE_METRICS.map((m) => [m, table.values[m] ?? null])) as Record<typeof BASE_METRICS[number], Row | null>;

  const revenueLessCost = combine(base.revenue, base.costOfRevenue, (r, c) => r - c);
  const grossProfit = base.grossProfit?.map((cell, i) => cell ?? revenueLessCost?.[i] ?? null) ?? revenueLessCost;
  const freeCashFlow = combine(base.operatingCashFlow, base.capex, (o, c) => o - c);
  const ofRevenue = (row: Row | null) => combine(row, base.revenue, (x, r) => (r > 0 ? x / r : null));

  const rows: Record<ComputedMetric, Row | null> = {
    ...base,
    grossProfit,
    freeCashFlow,
    revenueGrowthYoY: growthRow(base.revenue, yearBack),
    revenueGrowthQoQ: growthRow(base.revenue, isAnnual ? null : 1),
    grossMargin: ofRevenue(grossProfit),
    operatingMargin: ofRevenue(base.operatingIncome),
    netMargin: ofRevenue(base.netIncome),
    fcfMargin: ofRevenue(freeCashFlow),
    capexPctRevenue: ofRevenue(base.capex),
    rndPctRevenue: ofRevenue(base.rnd),
    sbcPctRevenue: ofRevenue(base.sbc),
    // Companies leave short-term investments out of the balance sheet when they have none.
    cashAndInvestments: base.cash?.map((cell, i) =>
      cell && computed(cell.value + (base.shortTermInvestments?.[i]?.value ?? 0))) ?? null,
    inventoryGrowthYoY: growthRow(base.inventory, yearBack),
  };

  const toSeries = (metric: ComputedMetric, row: Row): Series => {
    const unit = METRIC_UNITS[metric];
    const change = unit === 'percent' ? difference : growth;
    const values = valuesOf(row);
    const qoq = isAnnual ? values.map(() => null) : change(values, 1);
    const yoy = change(values, yearBack);
    const rowSource = row.find((cell) => cell !== null)?.source ?? 'computed';
    return {
      metric, unit, changeUnit: unit === 'percent' ? 'pp' : 'pct',
      points: table.periods.map((period, i): DataPoint => ({
        period: period.key, value: values[i], qoq: qoq[i], yoy: yoy[i], source: row[i]?.source ?? rowSource,
        ...(row[i]?.flags.length ? { flags: row[i].flags } : {}),
      })),
    };
  };
  return Object.fromEntries(Object.entries(rows).map(([metric, row]) =>
    [metric, row && toSeries(metric as ComputedMetric, row)])) as Record<ComputedMetric, Series | null>;
}
