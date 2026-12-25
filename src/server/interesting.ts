import { sampleInteresting } from '@/fixtures/technical/sampleInteresting';
import { companyName } from '@/src/companies/names';
import { candlesFetchedAt, isFresh, maxAgeMs, storedCandles } from '@/src/store/candles';
import type { Database } from '@/src/store/db';
import { listMarks } from '@/src/store/marks';
import { findTicker } from '@/src/store/tickers';
import { listTickers } from '@/src/store/watchlist';
import { TECH_COMPANIES } from '@/src/strength/techCompanies';
import { BIG_STOCKS } from '@/src/technical/bigStocks';
import type { InterestingCharts, InterestingStock } from '@/src/technical/interesting';
import { findSetup, type SetupChart } from '@/src/technical/setups';
import type { CandleSourceId, TechSettings } from '@/src/technical/types';
import { forEachLimited, HOUR, MINUTE, withPatience } from './cached';
import { isFixtureMode, liveDeps, type LiveDeps } from './live';
import { candlesOf } from './prices';
import { refreshStrongCompanies, storedStrength } from './strongCompanies';
import { isDone } from './technical';

const AT_ONCE = 4;                  // requests to the price source at the same time
const PRICES_AGE = HOUR;            // the scan is content with older prices than a chart, which asks every 15 minutes
const PATIENCE = 1500;              // milliseconds until the first answer; the rest is fetched behind it
const RETRY_AFTER = 5 * MINUTE;
const FAILURES_IN_A_ROW = 8;        // then the source is down or has had enough, and the others are not asked for

/** What the last candles of a stock say, kept so that asking again does not read and compute all of them again. */
interface Checked { key: string; setup: SetupChart | null; lastT: number; complete: boolean; source: CandleSourceId; }
interface Scan { running: Promise<void> | null; failedAt: Map<string, number>; checked: Map<string, Checked>; }

const scans = new WeakMap<Database, Scan>();

function scanOf(db: Database): Scan {
  const scan = scans.get(db) ?? { running: null, failedAt: new Map(), checked: new Map() };
  scans.set(db, scan);
  return scan;
}

interface Scanned { ticker: string; name: string; own: boolean; }

/** Every stock once: those of the watchlist, which are also the first to get prices, and then the other big ones. */
function stocksToScan(db: Database): Scanned[] {
  const own = listTickers(db);
  const listed = new Set(own);
  return [
    ...own.map((ticker) => ({ ticker, name: companyName(ticker, findTicker(db, ticker)?.name ?? ticker), own: true })),
    ...BIG_STOCKS.filter(({ ticker }) => !listed.has(ticker)).map(({ ticker, name }) => ({ ticker, name, own: false })),
  ];
}

/** The stocks whose prices are missing or too old, without those that failed a moment ago. */
function dueStocks(stocks: Scanned[], { db, now }: LiveDeps, { failedAt }: Scan): string[] {
  const at = now();
  const maxAge = Math.max(maxAgeMs(at), PRICES_AGE);
  return stocks.map(({ ticker }) => ticker).filter((ticker) => {
    const fetchedAt = candlesFetchedAt(db, ticker, '1d');
    if (fetchedAt && isFresh(fetchedAt, at, maxAge)) return false;
    return at.getTime() - (failedAt.get(ticker) ?? -Infinity) >= RETRY_AFTER;
  });
}

async function fetchPrices(deps: LiveDeps, { failedAt }: Scan, tickers: string[]): Promise<void> {
  // The second source allows a few requests a minute, which are for the chart of a stock and not for a scan.
  const source = { ...deps, candleSources: deps.candleSources.slice(0, 1) };
  let inARow = 0;
  await forEachLimited(tickers, AT_ONCE, async (ticker) => {
    const fail = () => { failedAt.set(ticker, deps.now().getTime()); };
    if (inARow >= FAILURES_IN_A_ROW) { fail(); return; }
    try {
      const daily = await candlesOf(source, ticker, '1d');
      if (daily && !daily.stale) {
        inARow = 0;
        failedAt.delete(ticker);
        return;
      }
      // Without an answer the stored candles come back, and null is a ticker that the source does not know.
      if (daily) inARow += 1;
    } catch (error) {
      console.warn(`No prices of ${ticker} for the interesting charts:`, error);
      inARow += 1;
    }
    fail();
  });
}

function check({ db }: LiveDeps, { checked }: Scan, ticker: string, settings: TechSettings): Checked | null {
  const marks = listMarks(db, ticker);
  const key = JSON.stringify([candlesFetchedAt(db, ticker, '1d'), settings.pivotStrength, marks]);
  const known = checked.get(ticker);
  if (known?.key === key) return known;
  const daily = storedCandles(db, ticker, '1d');
  if (!daily) return null;
  const complete = isDone(daily, '1d');
  const result: Checked = {
    key, setup: findSetup(daily.candles, { settings, marks, complete }), lastT: daily.candles[daily.candles.length - 1].t, complete, source: daily.source,
  };
  checked.set(ticker, result);
  return result;
}

/**
 * The stocks of the watchlist and the big stocks whose daily chart shows something now, by the lines that their own chart page draws. It answers with
 * the prices there are, and fetches the missing ones in the background: `waiting` says how many are still on their way. With storedOnly it fetches
 * nothing and answers at once; `waiting` then counts the stocks whose prices are missing or too old. The reports that say which companies are strong
 * are never waited for.
 */
export async function listInterestingCharts(settings: TechSettings, given?: LiveDeps, { storedOnly = false } = {}): Promise<InterestingCharts> {
  if (!given && isFixtureMode()) return sampleInteresting();
  const deps = given ?? liveDeps();
  const scan = scanOf(deps.db);
  const stocks = stocksToScan(deps.db);
  const due = dueStocks(stocks, deps, scan);
  if (due.length > 0 && !storedOnly) {
    scan.running ??= fetchPrices(deps, scan, due).finally(() => { scan.running = null; });
    await withPatience(scan.running, PATIENCE);
  }

  const isLoadingReports = storedOnly || refreshStrongCompanies(deps);
  const { strong, unread } = storedStrength(deps);

  const known = stocks.flatMap((stock) => {
    const found = check(deps, scan, stock.ticker, settings);
    return found ? [{ ...stock, ...found }] : [];
  });
  const newest = known.reduce<Checked | null>((best, one) => (best && best.lastT >= one.lastT ? best : one), null);
  const withPrices = new Set(known.map(({ ticker }) => ticker));
  return {
    stocks: known.flatMap(({ ticker, name, own, setup, lastT }): InterestingStock[] => {
      const isOld = scan.failedAt.has(ticker) || lastT < newest!.lastT;
      return setup ? [{ ticker, name, ...setup, oldPricesT: isOld ? lastT : null, own, strong: strong.has(ticker) }] : [];
    }),
    ownScanned: known.filter(({ own }) => own).length,
    scanned: known.length,
    failed: stocks.map(({ ticker }) => ticker).filter((ticker) => scan.failedAt.has(ticker) && !withPrices.has(ticker)),
    waiting: scan.running || storedOnly ? dueStocks(stocks, deps, scan).length : 0,
    strongChecked: TECH_COMPANIES.length - unread.length,
    strongWaiting: isLoadingReports && unread.length > 0,
    sources: [...new Set(known.map(({ source }) => source))],
    asOf: newest && { t: newest.lastT, complete: newest.complete },
  };
}
