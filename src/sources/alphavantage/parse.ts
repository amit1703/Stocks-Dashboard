import { z } from 'zod';
import type { BaseMetricId } from '@/src/contract/ids';
import type { RawFact } from '@/src/sources/types';

const INCOME_FIELDS: Partial<Record<BaseMetricId, string>> = {
  revenue: 'totalRevenue',
  costOfRevenue: 'costOfRevenue',
  grossProfit: 'grossProfit',
  operatingIncome: 'operatingIncome',
  netIncome: 'netIncome',
  rnd: 'researchAndDevelopment',
};
const CASH_FLOW_FIELDS: Partial<Record<BaseMetricId, string>> = {
  operatingCashFlow: 'operatingCashflow',
  capex: 'capitalExpenditures',
  sbc: 'stockBasedCompensation',
};
const BALANCE_FIELDS: Partial<Record<BaseMetricId, string>> = {
  cash: 'cashAndCashEquivalentsAtCarryingValue',
  shortTermInvestments: 'shortTermInvestments',
  totalDebt: 'shortLongTermDebtTotal',
  inventory: 'inventory',
  sharesDiluted: 'commonStockSharesOutstanding',
};
const POINT_IN_TIME: ReadonlySet<BaseMetricId> = new Set(['cash', 'shortTermInvestments', 'totalDebt', 'inventory', 'backlog']);

const reportSchema = z.object({ fiscalDateEnding: z.string(), reportedCurrency: z.string() }).catchall(z.unknown());
const statementSchema = z.object({ quarterlyReports: z.array(reportSchema).default([]) });

const DAY = 86_400_000;
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const dayAfter = (iso: string) => toIso(Date.parse(iso) + DAY);

// Three months back, plus one day. A month-end stays a month-end (May 31 -> Feb 28).
function defaultStart(end: string): string {
  const [year, month, day] = end.split('-').map(Number);
  const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const target = day === daysIn(year, month) ? 31 : day;
  const first = new Date(Date.UTC(year, month - 4, 1));
  const lastDay = daysIn(first.getUTCFullYear(), first.getUTCMonth() + 1);
  return dayAfter(toIso(first.getTime() + (Math.min(target, lastDay) - 1) * DAY));
}

// The day after the previous report, unless a report is missing in between.
function quarterStart(end: string, previousEnd: string | undefined): string {
  if (previousEnd) {
    const days = (Date.parse(end) - Date.parse(previousEnd)) / DAY;
    if (days >= 80 && days <= 100) return dayAfter(previousEnd);
  }
  return defaultStart(end);
}

function parseStatement(json: unknown, fields: Partial<Record<BaseMetricId, string>>): RawFact[] {
  const reports = [...statementSchema.parse(json).quarterlyReports]
    .sort((a, b) => a.fiscalDateEnding.localeCompare(b.fiscalDateEnding));
  return reports.flatMap((report, i) => {
    const end = report.fiscalDateEnding;
    const start = quarterStart(end, reports[i - 1]?.fiscalDateEnding);
    return (Object.entries(fields) as [BaseMetricId, string][]).flatMap(([metric, field]): RawFact[] => {
      const raw = report[field];
      const value = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN; // 'None' is NaN too
      if (!Number.isFinite(value)) return [];
      return [{
        metric,
        start: POINT_IN_TIME.has(metric) ? null : start,
        end,
        value: metric === 'capex' ? Math.abs(value) : value,
        currency: metric === 'sharesDiluted' ? null : report.reportedCurrency,
        form: 'AV',
        filed: end,
        source: 'alphavantage',
      }];
    });
  });
}

export function parseAlphaVantage(income: unknown, balance: unknown, cashFlow: unknown): RawFact[] {
  return [
    ...parseStatement(income, INCOME_FIELDS),
    ...parseStatement(balance, BALANCE_FIELDS),
    ...parseStatement(cashFlow, CASH_FLOW_FIELDS),
  ];
}
