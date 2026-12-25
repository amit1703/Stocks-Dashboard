import { formatCalendarLabel } from '@/src/contract/format';
import type { Period } from '@/src/contract/types';
import type { RawFact } from '@/src/sources/types';

export type Quarter = 1 | 2 | 3 | 4;

const DAY_MS = 24 * 60 * 60 * 1000;
export const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
/** Days from one date to another; 0 for the same date. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

export type Span = 1 | 2 | 3 | 4;
// Number of quarters covered. Wide enough for calendars with quarters of 12 and 16 weeks.
const SPANS: [span: Span, minDays: number, maxDays: number][] = [[1, 75, 120], [2, 160, 200], [3, 245, 290], [4, 350, 380]];

/** How many quarters a duration fact covers, or null for a point in time or another length. */
export function spanOf(fact: RawFact): Span | null {
  if (fact.start === null) return null;
  const days = daysBetween(fact.start, fact.end) + 1;
  return SPANS.find(([, min, max]) => days >= min && days <= max)?.[0] ?? null;
}

// 52/53-week years can end in the first days of the next month, so dates are moved a week back first.
const nominalMonth = (end: string) => new Date(addDays(end, -7));

/** Most frequent end month of annual revenue, or else of net income or cash flow. A mode, because some 10-Qs also report trailing twelve months. */
export function detectFiscalYearEndMonth(facts: RawFact[]): number {
  for (const metric of ['revenue', 'netIncome', 'operatingCashFlow']) {
    const counts = new Map<number, number>();
    for (const f of facts) {
      if (f.metric !== metric || spanOf(f) !== 4) continue;
      const month = nominalMonth(f.end).getUTCMonth() + 1;
      counts.set(month, (counts.get(month) ?? 0) + 1);
    }
    if (counts.size > 0) return [...counts].sort((a, b) => b[1] - a[1])[0][0];
  }
  return 12;
}

/** The fiscal year and the quarter that end on, or close to, this date. */
export function fiscalPosition(end: string, fyEndMonth: number): { fiscalYear: number; quarter: Quarter } {
  const nominal = nominalMonth(end);
  const fiscalYear = nominal.getUTCFullYear() + (nominal.getUTCMonth() + 1 > fyEndMonth ? 1 : 0);
  const yearStart = Date.UTC(fiscalYear - 1, fyEndMonth, 1);
  const quarters = Math.round((Date.parse(end) - yearStart) / DAY_MS / 91.3);
  return { fiscalYear, quarter: Math.min(4, Math.max(1, quarters)) as Quarter };
}

export function makePeriod(start: string, end: string, fyEndMonth: number, quarter: Quarter | null): Period {
  const { fiscalYear } = fiscalPosition(end, fyEndMonth);
  const shortYear = `FY${String(fiscalYear % 100).padStart(2, '0')}`;
  return {
    key: quarter === null ? `FY${fiscalYear}` : `FY${fiscalYear}-Q${quarter}`,
    fiscalYear,
    fiscalQuarter: quarter,
    label: quarter === null ? shortYear : `Q${quarter} ${shortYear}`,
    start,
    end,
    calendarLabel: formatCalendarLabel(start, end),
  };
}

// A report normally appears within 3 months of a quarter's end, and within 4 months of a year's end.
const MAX_AGE_DAYS = { quarter: 200, year: 500 };

/** Whether a newer report than the one for this period should have appeared by now. */
export const isOutdated = (latest: Period, now: Date): boolean =>
  (now.getTime() - Date.parse(latest.end)) / DAY_MS > MAX_AGE_DAYS[latest.fiscalQuarter === null ? 'year' : 'quarter'];
