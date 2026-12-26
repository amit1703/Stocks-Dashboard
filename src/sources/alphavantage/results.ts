import { z } from 'zod';

const DAY = 24 * 60 * 60 * 1000;
const REPORT_DAYS = 4;  // between the day in the calendar of Alpha Vantage and the filing
const QUARTER_DAYS = 20; // its quarters end with the month, also when those of the company end a week earlier

/** What analysts expected of the quarter in the release, and what they expect of the next. EPS is as analysts count it, which often leaves out one-time items. */
export interface Expectations {
  eps: { actual: number; expected: number } | null;
  revenueExpected: number | null;
  quarterEnd: string;
  next: { quarterEnd: string; revenue: number | null; eps: number | null } | null;
}

const number = z.unknown().transform((value) => {
  const parsed = typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN; // 'None' when it is not known
  return Number.isFinite(parsed) ? parsed : null;
});
const earningsSchema = z.object({ quarterlyEarnings: z.array(z.object({
  fiscalDateEnding: z.string(), reportedDate: z.string(), reportedEPS: number, estimatedEPS: number,
})) });
const estimatesSchema = z.object({ estimates: z.array(z.object({
  date: z.string(), horizon: z.string(), eps_estimate_average: number, revenue_estimate_average: number,
})) });

const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / DAY;
export const isSameQuarter = (a: string, b: string): boolean => daysApart(a, b) <= QUARTER_DAYS;

/** From the EARNINGS and EARNINGS_ESTIMATES services, or null when they do not have the results of that day yet. */
export function parseExpectations(earnings: unknown, estimates: unknown, releasedOn: string): Expectations | null {
  const reported = earningsSchema.safeParse(earnings).data?.quarterlyEarnings.find(({ reportedDate }) => daysApart(reportedDate, releasedOn) <= REPORT_DAYS);
  if (!reported) return null;
  const quarters = (estimatesSchema.safeParse(estimates).data?.estimates ?? []).filter(({ horizon }) => horizon === 'fiscal quarter');
  const { fiscalDateEnding: quarterEnd, reportedEPS: actual, estimatedEPS: expected } = reported;
  const next = quarters.filter(({ date }) => date > quarterEnd && !isSameQuarter(date, quarterEnd)).sort((a, b) => a.date.localeCompare(b.date))[0];
  const isNext = next && daysApart(next.date, quarterEnd) <= 92 + QUARTER_DAYS;
  const result: Expectations = {
    quarterEnd,
    eps: actual !== null && expected !== null ? { actual, expected } : null,
    revenueExpected: quarters.find(({ date }) => isSameQuarter(date, quarterEnd))?.revenue_estimate_average ?? null,
    next: isNext ? { quarterEnd: next.date, revenue: next.revenue_estimate_average, eps: next.eps_estimate_average } : null,
  };
  return result.eps || result.revenueExpected !== null ? result : null;
}

const transcriptSchema = z.object({ transcript: z.array(z.object({ speaker: z.string(), title: z.string().nullish(), content: z.string() })) });
const ORDINALS = ['first', 'second', 'third', 'fourth'];

/** What was said on the call, or null when there is no transcript, or when it opens with another quarter. */
export function parseTranscript(json: unknown, quarter: 1 | 2 | 3 | 4): string | null {
  const parts = transcriptSchema.safeParse(json).data?.transcript ?? [];
  const text = parts.map(({ speaker, title, content }) => `${speaker}${title ? ` (${title})` : ''}: ${content}`).join('\n');
  const named = new RegExp(String.raw`\b(?:${ORDINALS[quarter - 1]}[- ]quarter|Q${quarter})\b`, 'i');
  return named.test(text.slice(0, 6000)) ? text : null;
}
