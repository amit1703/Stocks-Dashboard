import type { NextReport } from '@/src/contract/types';
import { parseResultsTimes } from '@/src/news/filings';
import type { ReportCalendar } from '@/src/sources/alphavantage/calendar';
import { isSecNotFound } from '@/src/sources/sec';
import { parseReleases, type Release } from '@/src/sources/sec/release';
import { estimateNextReport } from '@/src/sources/sec/results';
import { getCachedAnyAge, putCached } from '@/src/store/cache';
import type { TickerRow } from '@/src/store/tickers';
import { newYorkTime } from '@/src/technical/candles';
import { cached, DAY, HOUR, once } from './cached';
import { unavailable, type LiveDeps } from './live';

const RECORD = 'sec-company-2'; // the number changes when a record holds more than before
const CALENDAR = 'report-calendar';

/** resultsAt: when the company filed its quarterly results, newest first. Foreign companies file none. */
/** releases: the filings that may hold results, also those of foreign companies. */
export interface CompanyRecord { sic: string | null; resultsAt: string[]; releases: Release[]; }
const NO_RECORD: CompanyRecord = { sic: null, resultsAt: [], releases: [] };

function parseRecord(json: unknown): CompanyRecord {
  const { sic, filings } = (json ?? {}) as { sic?: string; filings?: unknown };
  return { sic: sic ?? null, resultsAt: filings ? parseResultsTimes(json) : [], releases: filings ? parseReleases(json) : [] };
}

const fetchRecord = ({ cik }: TickerRow, deps: LiveDeps) => once(deps.db, `${RECORD}/${cik}`, () =>
  cached(deps, RECORD, cik, 12 * HOUR, async () => parseRecord(await deps.fetchSecJson(`https://data.sec.gov/submissions/CIK${cik}.json`))));

/** What the SEC knows about a company, for extras that a page can do without: a failure is an empty record. */
export async function loadCompanyRecord(row: TickerRow, deps: LiveDeps): Promise<CompanyRecord> {
  try {
    return (await fetchRecord(row, deps)).body;
  } catch (error) {
    if (!isSecNotFound(error)) console.warn(`No company record for ${row.ticker}:`, error);
    return NO_RECORD;
  }
}

/** When the company filed its quarterly results, newest first. Empty when it files none. */
export async function loadResultsTimes(row: TickerRow, deps: LiveDeps): Promise<string[]> {
  try {
    return (await fetchRecord(row, deps)).body.resultsAt;
  } catch (error) {
    if (isSecNotFound(error)) return [];
    throw unavailable(deps, error);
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
  const { resultsAt } = getCachedAnyAge<CompanyRecord>(db, RECORD, cik)?.body ?? NO_RECORD;
  const expected = estimateNextReport(resultsAt.map((at) => newYorkTime(Date.parse(at) / 1000).date), today);
  return expected ? { date: expected, estimated: true } : null;
}
