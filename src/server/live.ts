import type { RawFact, StatementSource } from '@/src/sources/types';
import { companyName, tickersNamed } from '@/src/companies/names';
import type { SearchResult, SourceId, StockPrice } from '@/src/contract/types';
import { alphaVantageQuery, createAlphaVantageSource, fetchAlphaVantageJson, type AlphaVantageQuery } from '@/src/sources/alphavantage';
import { fetchReportCalendar, type ReportCalendar } from '@/src/sources/alphavantage/calendar';
import { createManualSource } from '@/src/sources/manual';
import { pausing } from '@/src/sources/pausing';
import { createSecSource, fetchSecJson, fetchSecText } from '@/src/sources/sec';
import { createTwelveDataCandleSource } from '@/src/sources/twelvedata';
import { createYahooCandleSource } from '@/src/sources/yahoo';
import { countCallsToday, getCachedAnyAge, putCached, recordCall } from '@/src/store/cache';
import { openDb, type Database } from '@/src/store/db';
import { getOverride } from '@/src/store/overrides';
import { findTicker, parseSecTickers, replaceTickers, searchTickers, type TickerRow } from '@/src/store/tickers';
import type { CompanyPageData } from '@/src/contract/types';
import type { CandleSource } from '@/src/technical/types';
import { assemblePage, isForeignFiler } from './assemble';
import { cached, DAY, HOUR, inLine, once, withPatience } from './cached';
import { candlesOf, priceOf } from './prices';
import { loadCompanyRecord, loadReportCalendar, storedNextReport } from './reports';

export interface LiveDeps {
  db: Database;
  fetchSecJson: (url: string) => Promise<unknown>;
  fetchSecText: (url: string) => Promise<string>;
  /** The SEC refuses its ticker list to requests without a contact address. */
  hasSecContact: boolean;
  manual: StatementSource;
  alphaVantage: StatementSource | null;   // null without a key
  askAlphaVantage: AlphaVantageQuery | null; // the same, for one request; ask it through alphaVantageCall
  reportCalendar: (() => Promise<ReportCalendar>) | null;   // null without an Alpha Vantage key
  candleSources: CandleSource[];          // in the order in which they are asked
  now: () => Date;
}

/** Nothing stored, and the SEC or the price sources did not answer. */
export class UpstreamUnavailableError extends Error {
  constructor(readonly code: 'upstream_unavailable' | 'sec_contact_missing', cause: unknown) {
    super(code === 'sec_contact_missing' ? 'SEC_CONTACT is not set' : 'A source could not be reached', { cause });
    this.name = 'UpstreamUnavailableError';
  }
}

export const isFixtureMode = () => process.env.DATA_MODE === 'fixtures';

function createDeps(): LiveDeps {
  const db = openDb();
  const now = () => new Date();
  const { ALPHAVANTAGE_API_KEY: avKey, TWELVEDATA_API_KEY: twelveDataKey, SEC_CONTACT } = process.env;
  const countedFetch = (url: string) => {
    recordCall(db, 'alphavantage');
    return fetchAlphaVantageJson(url);
  };
  return {
    db, fetchSecJson, fetchSecText,
    hasSecContact: Boolean(SEC_CONTACT),
    manual: createManualSource(),
    // One company takes three requests, and each one, answered or not, counts towards the daily quota.
    alphaVantage: avKey ? createAlphaVantageSource(avKey, countedFetch) : null,
    askAlphaVantage: avKey ? alphaVantageQuery(avKey, countedFetch) : null,
    reportCalendar: avKey ? () => {
      recordCall(db, 'alphavantage');
      return fetchReportCalendar(avKey);
    } : null,
    candleSources: [createYahooCandleSource(), ...(twelveDataKey ? [createTwelveDataCandleSource(twelveDataKey)] : [])]
      .map((source) => pausing(source, now)),
    now,
  };
}

// On globalThis, because the development server loads this module again after every code change.
const shared = globalThis as { __liveDeps?: LiveDeps };
export const liveDeps = (): LiveDeps => (shared.__liveDeps ??= createDeps());

const MAX_RESULTS = 8;
const MAX_ALPHA_VANTAGE_CALLS = 22; // of 25 a day; one company takes 3
const CALENDAR_PATIENCE = 4000;     // milliseconds
const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
export const formatDay = (iso: string) => DATE.format(new Date(iso));

/** Nothing stored and no answer, with the reason when it is known. */
export const unavailable = (deps: LiveDeps, cause: unknown) =>
  new UpstreamUnavailableError(deps.hasSecContact ? 'upstream_unavailable' : 'sec_contact_missing', cause);

/** One request to Alpha Vantage, in line with the others and within the limit of the day. */
export const alphaVantageCall = (deps: LiveDeps, service: string, params: Record<string, string>): Promise<unknown> => inLine(deps.db, async () => {
  if (!deps.askAlphaVantage) throw new Error('No Alpha Vantage key');
  if (countCallsToday(deps.db, 'alphavantage', deps.now()) >= MAX_ALPHA_VANTAGE_CALLS) throw new Error('Daily limit reached');
  return deps.askAlphaVantage(service, params);
});

// ---- tickers -------------------------------------------------------------------------------------

export async function ensureTickers(deps: LiveDeps): Promise<void> {
  const { db, now } = deps;
  const loaded = getCachedAnyAge<number>(db, 'sec-tickers', 'all');
  if (loaded && now().getTime() - Date.parse(loaded.fetchedAt) <= 7 * DAY) return;
  const refresh = once(db, 'tickers', async () => {
    const rows = parseSecTickers(await deps.fetchSecJson('https://www.sec.gov/files/company_tickers.json'));
    replaceTickers(db, rows);
    putCached(db, 'sec-tickers', 'all', rows.length, now());
  });
  if (loaded) {
    refresh.catch((error) => console.warn('The ticker list could not be refreshed:', error)); // the old list still works
    return;
  }
  await refresh.catch((error) => { throw unavailable(deps, error); });
}

export async function searchLive(q: string, deps: LiveDeps): Promise<SearchResult[]> {
  if (!q.trim()) return [];
  await ensureTickers(deps);
  return bestFirst(q, tickersNamed(q).flatMap((ticker) => findTicker(deps.db, ticker) ?? []), searchTickers(deps.db, q));
}

/** The ticker that was typed, then well-known companies of that name, and then whatever else has the text in it. */
export function bestFirst(q: string, named: SearchResult[], others: SearchResult[]): SearchResult[] {
  const typed = others.filter(({ ticker }) => ticker === q.trim().toUpperCase());
  const byTicker = new Map([...typed, ...named, ...others].map(({ ticker, name }) => [ticker, { ticker, name: companyName(ticker, name) }]));
  return [...byTicker.values()].slice(0, MAX_RESULTS);
}

// ---- company page --------------------------------------------------------------------------------

interface ForeignQuarters { facts: RawFact[]; source: SourceId | null; stale?: string; hint?: string }

async function loadForeignQuarters(row: TickerRow, deps: LiveDeps): Promise<ForeignQuarters> {
  const manual = await deps.manual.fetchFacts(row);
  if (manual.length > 0) return { facts: manual, source: 'manual' };

  let hint = 'Add ALPHAVANTAGE_API_KEY to .env.local to see quarters.';
  try {
    const { body, fetchedAt, error } = await cached(deps, 'alphavantage-facts', row.ticker, 7 * DAY, () => inLine(deps.db, async () => {
      if (!deps.alphaVantage) throw new Error('No Alpha Vantage key');
      hint = 'Alpha Vantage could not provide quarters right now: its daily limit may be used up. Try again tomorrow.';
      const failed = getCachedAnyAge(deps.db, 'alphavantage-failed', row.ticker);
      if (failed && deps.now().getTime() - Date.parse(failed.fetchedAt) <= 6 * HOUR) throw new Error('Failed less than 6 hours ago');
      if (countCallsToday(deps.db, 'alphavantage', deps.now()) >= MAX_ALPHA_VANTAGE_CALLS) throw new Error('Daily limit reached');
      try {
        return await deps.alphaVantage.fetchFacts(row);
      } catch (error) {
        putCached(deps.db, 'alphavantage-failed', row.ticker, true, deps.now()); // each attempt costs up to 3 calls
        throw error;
      }
    }));
    return {
      facts: body, source: 'alphavantage',
      hint: 'Alpha Vantage has no quarters for it either.',
      ...(error !== undefined && { stale: `Quarterly figures were last updated on ${formatDay(fetchedAt)}.` }),
    };
  } catch (error) {
    if (deps.alphaVantage) console.warn(`No quarters for ${row.ticker}:`, error);
    return { facts: [], source: null, hint };
  }
}

// Preferred shares, warrants and units share the filings of the company, but their price says nothing about its value.
const NOT_COMMON = /-(P[A-Z]?|WTA?|WS|UN?|RI?)$/;

async function loadPrice(row: TickerRow, deps: LiveDeps): Promise<{ price: StockPrice | null; stale?: string }> {
  try {
    const candles = await candlesOf(deps, row.ticker, '1d');
    if (!candles) return { price: null };
    const price = priceOf(candles);
    return { price, ...(candles.stale && { stale: `The share price could not be updated. It is from ${formatDay(price.asOf)}.` }) };
  } catch (error) {
    console.warn(`No price for ${row.ticker}:`, error);
    return { price: null };
  }
}

async function buildPage(row: TickerRow, deps: LiveDeps, resultsOnly: boolean): Promise<CompanyPageData> {
  const [sec, record, { price, stale: stalePrice }] = await Promise.all([
    cached(deps, 'sec-facts', row.cik, DAY, () => createSecSource(deps.fetchSecJson).fetchFacts(row))
      .catch((error) => { throw unavailable(deps, error); }),
    loadCompanyRecord(row, deps),
    resultsOnly ? { price: null, stale: undefined } : loadPrice(row, deps),
    resultsOnly ? undefined : withPatience(loadReportCalendar(deps), CALENDAR_PATIENCE),
  ]);
  const foreign: ForeignQuarters = isForeignFiler(sec.body) ? await loadForeignQuarters(row, deps) : { facts: [], source: null };
  const stale = [
    sec.error !== undefined && `The SEC could not be reached. These figures were last updated on ${formatDay(sec.fetchedAt)}.`,
    foreign.stale, stalePrice,
  ].filter(Boolean).join(' ');

  const page = assemblePage({
    ticker: row.ticker, name: companyName(row.ticker, row.name), cik: row.cik, sic: record.sic ?? undefined,
    secFacts: sec.body, foreignQuarterFacts: foreign.facts, foreignSource: foreign.source,
    quote: price, nextReport: storedNextReport(row, deps), override: getOverride(row.ticker), now: new Date(sec.fetchedAt),
    staleNotice: stale || undefined, noMultiples: NOT_COMMON.test(row.ticker) ? 'Valuation is shown only for common shares.' : undefined, quarterlyHint: foreign.hint,
  });
  putCached(deps.db, 'page', row.ticker, page, deps.now()); // read by the watchlist
  return page;
}

/**
 * The page of a company, or null when the SEC does not list the ticker. resultsOnly leaves out the price and the
 * request for the report calendar, for a check of many companies at once.
 */
export async function loadLivePage(ticker: string, deps: LiveDeps, resultsOnly = false): Promise<CompanyPageData | null> {
  await ensureTickers(deps);
  const row = findTicker(deps.db, ticker) ?? findTicker(deps.db, ticker.replaceAll('.', '-'));
  return row && once(deps.db, `${resultsOnly ? 'results' : 'page'}/${row.ticker}`, () => buildPage(row, deps, resultsOnly));
}
