import type { NextReport } from '@/src/contract/types';
import type { ReportCalendar } from '@/src/sources/alphavantage/calendar';
import { isSecNotFound } from '@/src/sources/sec';
import { estimateNextReport, parseSubmissions, type CompanyRecord } from '@/src/sources/sec/results';
import { getCachedAnyAge, putCached } from '@/src/store/cache';
import type { TickerRow } from '@/src/store/tickers';
import { newYorkTime } from '@/src/technical/candles';
import { cached, DAY, HOUR, once } from './cached';
import type { LiveDeps } from './live';

const RECORD = 'sec-company';
const CALENDAR = 'report-calendar';
const NO_RECORD: CompanyRecord = { sic: null, results: [] };

/** The industry code of a company and the days of its past reports. Only extras depend on it, so a failure is no error. */
export async function loadCompanyRecord({ cik }: TickerRow, deps: LiveDeps): Promise<CompanyRecord> {
  try {
    const { body } = await once(deps.db, `${RECORD}/${cik}`, () => cached(deps, RECORD, cik, DAY,
      async () => parseSubmissions(await deps.fetchSecJson(`https://data.sec.gov/submissions/CIK${cik}.json`))));
    return body;
  } catch (error) {
    if (!isSecNotFound(error)) console.warn(`No company record for CIK ${cik}:`, error);
    return NO_RECORD;
  }
}

/** One request a day for all companies. After a failure the next attempt is six hours later. */
export async function loadReportCalendar(deps: LiveDeps): Promise<void> {
  const { db, now, reportCalendar } = deps;
  if (!reportCalendar) return;
  const failed = getCachedAnyAge(db, `${CALENDAR}-failed`, 'all');
  if (failed && now().getTime() - Date.parse(failed.fetchedAt) <= 6 * HOUR) return;
  try {
    const { error } = await once(db, CALENDAR, () => cached(deps, CALENDAR, 'all', DAY, reportCalendar));
    if (error !== undefined) throw error;
  } catch (error) {
    putCached(db, `${CALENDAR}-failed`, 'all', true, now());
    console.warn('No calendar of the next reports:', error);
  }
}

/** The next report by what is stored, without fetching anything: its known day, or else the one that a year ago suggests. */
export function storedNextReport({ ticker, cik }: TickerRow, { db, now }: LiveDeps): NextReport | null {
  const today = newYorkTime(now().getTime() / 1000).date;
  const known = getCachedAnyAge<ReportCalendar>(db, CALENDAR, 'all')?.body[ticker];
  if (known && known >= today) return { date: known, estimated: false };
  const expected = estimateNextReport(getCachedAnyAge<CompanyRecord>(db, RECORD, cik)?.body.results ?? [], today);
  return expected ? { date: expected, estimated: true } : null;
}
