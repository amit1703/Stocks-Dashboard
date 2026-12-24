import type { RawFact, PriceQuote, PriceSource, StatementSource } from '@/src/sources/types';
import type { SearchResult, SourceId } from '@/src/contract/types';
import { createAlphaVantageSource, fetchAlphaVantageJson } from '@/src/sources/alphavantage';
import { createFinnhubPriceSource } from '@/src/sources/finnhub';
import { createManualSource } from '@/src/sources/manual';
import { pausing } from '@/src/sources/pausing';
import { createSecSource, fetchSecJson, isSecNotFound } from '@/src/sources/sec';
import { createTwelveDataCandleSource } from '@/src/sources/twelvedata';
import { createYahooCandleSource } from '@/src/sources/yahoo';
import { parseResultsTimes } from '@/src/news/filings';
import { countCallsToday, getCachedAnyAge, putCached, recordCall } from '@/src/store/cache';
import { openDb, type Database } from '@/src/store/db';
import { getOverride } from '@/src/store/overrides';
import { findTicker, parseSecTickers, replaceTickers, searchTickers, type TickerRow } from '@/src/store/tickers';
import type { CompanyPageData } from '@/src/contract/types';
import type { CandleSource } from '@/src/technical/types';
import { assemblePage, isForeignFiler } from './assemble';

export interface LiveDeps {
  db: Database;
  fetchSecJson: (url: string) => Promise<unknown>;
  /** The SEC refuses its ticker list to requests without a contact address. */
  hasSecContact: boolean;
  manual: StatementSource;
  alphaVantage: StatementSource | null;   // null without a key
  price: PriceSource | null;              // null without a key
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
  const { ALPHAVANTAGE_API_KEY: avKey, FINNHUB_API_KEY: finnhubKey, TWELVEDATA_API_KEY: twelveDataKey, SEC_CONTACT } = process.env;
  return {
    db, fetchSecJson,
    hasSecContact: Boolean(SEC_CONTACT),
    manual: createManualSource(),
    // One company takes three requests, and each one, answered or not, counts towards the daily quota.
    alphaVantage: avKey ? createAlphaVantageSource(avKey, (url) => {
      recordCall(db, 'alphavantage');
      return fetchAlphaVantageJson(url);
    }) : null,
    price: finnhubKey ? createFinnhubPriceSource(finnhubKey) : null,
    candleSources: [createYahooCandleSource(), ...(twelveDataKey ? [createTwelveDataCandleSource(twelveDataKey)] : [])]
      .map((source) => pausing(source, now)),
    now,
  };
}

// On globalThis, because the development server loads this module again after every code change.
const shared = globalThis as { __liveDeps?: LiveDeps };
export const liveDeps = (): LiveDeps => (shared.__liveDeps ??= createDeps());

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MAX_ALPHA_VANTAGE_CALLS = 22; // of 25 a day; one company takes 3
const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
export const formatDay = (iso: string) => DATE.format(new Date(iso));

// ---- shared work ---------------------------------------------------------------------------------

const running = new WeakMap<Database, Map<string, Promise<unknown>>>();

/** Requests that arrive while the same work is running wait for its result instead of starting it again. */
export function once<T>(db: Database, key: string, work: () => Promise<T>): Promise<T> {
  const tasks = running.get(db) ?? new Map<string, Promise<unknown>>();
  running.set(db, tasks);
  const existing = tasks.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const task = work().finally(() => tasks.delete(key));
  tasks.set(key, task);
  return task;
}

const lastInLine = new WeakMap<Database, Promise<unknown>>();

/** One company at a time, so that the daily limit is checked after the calls of the one before are counted. */
function inLine<T>(db: Database, work: () => Promise<T>): Promise<T> {
  const task = (lastInLine.get(db) ?? Promise.resolve()).then(work, work);
  lastInLine.set(db, task);
  return task;
}

const isEmptyList = (body: unknown) => Array.isArray(body) && body.length === 0;

interface Loaded<T> { body: T; fetchedAt: string; error?: unknown }

/** The stored copy while it is fresh, else a new one, else the stored copy whatever its age with the error. */
async function cached<T>({ db, now }: LiveDeps, source: string, key: string, maxAge: number, load: () => Promise<T>): Promise<Loaded<T>> {
  const stored = getCachedAnyAge<T>(db, source, key);
  if (stored && now().getTime() - Date.parse(stored.fetchedAt) <= maxAge) return stored;
  try {
    const body = await load();
    if (stored && isEmptyList(body) && !isEmptyList(stored.body)) throw new Error(`${source} no longer has figures for ${key}`);
    putCached(db, source, key, body, now());
    return { body, fetchedAt: now().toISOString() };
  } catch (error) {
    if (stored) return { ...stored, error };
    throw error;
  }
}

const unavailable = (deps: LiveDeps, cause: unknown) =>
  new UpstreamUnavailableError(deps.hasSecContact ? 'upstream_unavailable' : 'sec_contact_missing', cause);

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
  return searchTickers(deps.db, q);
}

// ---- company page --------------------------------------------------------------------------------

async function loadSic({ cik }: TickerRow, deps: LiveDeps): Promise<string | undefined> {
  try {
    const { body } = await cached(deps, 'sec-sic', cik, DAY, async () => {
      const json = await deps.fetchSecJson(`https://data.sec.gov/submissions/CIK${cik}.json`) as { sic?: string } | null;
      return json?.sic ?? null;
    });
    return body ?? undefined;
  } catch (error) {
    // Only the wording of some explanations depends on it.
    if (!isSecNotFound(error)) console.warn(`No industry code for CIK ${cik}:`, error);
    return undefined;
  }
}

/** When the company filed its latest results, newest first. Empty when it files none, or when the SEC does not answer. */
export async function loadResultsTimes({ cik }: TickerRow, deps: LiveDeps): Promise<string[]> {
  try {
    const { body } = await cached(deps, 'sec-results', cik, 12 * HOUR, async () =>
      parseResultsTimes(await deps.fetchSecJson(`https://data.sec.gov/submissions/CIK${cik}.json`)));
    return body;
  } catch (error) {
    if (!isSecNotFound(error)) console.warn(`No dates of results for CIK ${cik}:`, error);
    return [];
  }
}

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

async function loadQuote(row: TickerRow, deps: LiveDeps): Promise<{ quote: PriceQuote | null; stale?: string; note?: string }> {
  const { price } = deps;
  if (!price) return { quote: null };
  if (NOT_COMMON.test(row.ticker)) return { quote: null, note: 'Valuation is shown only for common shares.' };
  const note = 'The share price is not available right now.';
  try {
    const { body, error } = await cached(deps, 'finnhub', row.ticker, 15 * MINUTE,
      () => price.fetchQuote(row.ticker.replace('-', '.'))); // BRK-B at the SEC is BRK.B elsewhere
    if (error === undefined || !body) return { quote: body, note };
    return { quote: body, stale: `The share price could not be updated. It is from ${formatDay(body.asOf)}.` };
  } catch (error) {
    console.warn(`No price for ${row.ticker}:`, error);
    return { quote: null, note };
  }
}

async function buildPage(row: TickerRow, deps: LiveDeps): Promise<CompanyPageData> {
  const [sec, sic, price] = await Promise.all([
    cached(deps, 'sec-facts', row.cik, DAY, () => createSecSource(deps.fetchSecJson).fetchFacts(row))
      .catch((error) => { throw unavailable(deps, error); }),
    loadSic(row, deps),
    loadQuote(row, deps),
  ]);
  const foreign: ForeignQuarters = isForeignFiler(sec.body) ? await loadForeignQuarters(row, deps) : { facts: [], source: null };
  const stale = [
    sec.error !== undefined && `The SEC could not be reached. These figures were last updated on ${formatDay(sec.fetchedAt)}.`,
    foreign.stale, price.stale,
  ].filter(Boolean).join(' ');

  const page = assemblePage({
    ticker: row.ticker, name: row.name, cik: row.cik, sic,
    secFacts: sec.body, foreignQuarterFacts: foreign.facts, foreignSource: foreign.source,
    quote: price.quote, override: getOverride(row.ticker), now: new Date(sec.fetchedAt),
    staleNotice: stale || undefined, priceNote: price.note, quarterlyHint: foreign.hint,
  });
  putCached(deps.db, 'page', row.ticker, page, deps.now()); // read by the watchlist
  return page;
}

/** The page of a company, or null when the SEC does not list the ticker. */
export async function loadLivePage(ticker: string, deps: LiveDeps): Promise<CompanyPageData | null> {
  await ensureTickers(deps);
  const row = findTicker(deps.db, ticker) ?? findTicker(deps.db, ticker.replaceAll('.', '-'));
  return row && once(deps.db, `page/${row.ticker}`, () => buildPage(row, deps));
}
