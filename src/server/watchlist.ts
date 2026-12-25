import { loadSamplePage } from '@/fixtures';
import { sampleCandles } from '@/fixtures/technical/sampleCandles';
import { companyName } from '@/src/companies/names';
import type { CompanyPageData, NextReport, WatchlistItem } from '@/src/contract/types';
import { getCachedAnyAge } from '@/src/store/cache';
import { findTicker } from '@/src/store/tickers';
import { addTicker, inOrder, listTickers, orderTickers, removeTicker } from '@/src/store/watchlist';
import { forEachLimited, withPatience } from './cached';
import { ensureTickers, isFixtureMode, liveDeps, type LiveDeps } from './live';
import { candlesOf, quoteOf, storedQuote, type Quote } from './prices';
import { loadCompanyRecord, loadReportCalendar, storedNextReport } from './reports';

const AT_ONCE = 4;              // requests to one source at the same time
const REPORTS_PATIENCE = 4000;  // milliseconds

// Only for DATA_MODE=fixtures. In memory: changes are lost on restart.
let sampleTickers = ['NVDA', 'NBIS'];

const growthOf = (page: CompanyPageData): number | null => {
  // A company that reports only once a year has no quarterly growth.
  const { tiles } = page.quarterly.periods.length > 0 ? page.quarterly : page.annual;
  return tiles.find((t) => t.id === 'revenueGrowthYoY')?.value ?? null;
};

function toItem(ticker: string, more: { name?: string; page?: CompanyPageData | null; quote: Quote | null; nextReport: NextReport | null }): WatchlistItem {
  const { page, quote, nextReport } = more;
  const { trend, ...price } = quote ?? { trend: [] };
  return {
    ticker,
    name: companyName(ticker, more.name ?? page?.company.name ?? ticker),
    price: 'value' in price ? price : null,
    priceTrend: trend,
    nextReport,
    revenueGrowthYoY: page ? growthOf(page) : null,
  };
}

/** Shows what is stored, and never fetches anything. */
export async function listWatchlist(deps?: LiveDeps): Promise<WatchlistItem[]> {
  if (!deps && isFixtureMode()) {
    return sampleTickers.map((ticker) => {
      const page = loadSamplePage(ticker);
      const candles = sampleCandles(ticker);
      return toItem(ticker, { page, quote: candles && quoteOf(candles), nextReport: page?.nextReport ?? null });
    });
  }
  const live = deps ?? liveDeps();
  return listTickers(live.db).map((ticker) => {
    const row = findTicker(live.db, ticker);
    return toItem(ticker, {
      name: row?.name,
      page: getCachedAnyAge<CompanyPageData>(live.db, 'page', ticker)?.body,
      quote: storedQuote(live, ticker),
      nextReport: row && storedNextReport(row, live),
    });
  });
}

/** Loads the prices and report dates that are too old, and then shows the list. What could not be loaded stays as stored. */
export async function refreshWatchlist(deps?: LiveDeps): Promise<WatchlistItem[]> {
  if (!deps && isFixtureMode()) return listWatchlist();
  const live = deps ?? liveDeps();
  const tickers = listTickers(live.db);

  async function reports() {
    await ensureTickers(live).catch((error) => console.warn('No ticker list for the watchlist:', error));
    const rows = tickers.flatMap((ticker) => findTicker(live.db, ticker) ?? []);
    await Promise.all([loadReportCalendar(live), forEachLimited(rows, AT_ONCE, async (row) => { await loadCompanyRecord(row, live); })]);
  }
  const prices = forEachLimited(tickers, AT_ONCE, async (ticker) => {
    await candlesOf(live, ticker, '1d').catch((error) => console.warn(`No price for ${ticker}:`, error));
  });
  await Promise.all([prices, tickers.length > 0 ? withPatience(reports(), REPORTS_PATIENCE) : undefined]);
  return listWatchlist(live);
}

export async function addToWatchlist(ticker: string, deps?: LiveDeps): Promise<void> {
  if (!deps && isFixtureMode()) sampleTickers = [...new Set([...sampleTickers, ticker.toUpperCase()])];
  else addTicker((deps ?? liveDeps()).db, ticker);
}

export async function removeFromWatchlist(ticker: string, deps?: LiveDeps): Promise<void> {
  if (!deps && isFixtureMode()) sampleTickers = sampleTickers.filter((t) => t !== ticker.toUpperCase());
  else removeTicker((deps ?? liveDeps()).db, ticker);
}

/** Puts the list in this order. Companies that it leaves out keep their order after the others. */
export async function orderWatchlist(order: string[], deps?: LiveDeps): Promise<void> {
  if (!deps && isFixtureMode()) sampleTickers = inOrder(sampleTickers, order);
  else orderTickers((deps ?? liveDeps()).db, order);
}

export function listWatchlistTickers(deps?: LiveDeps): string[] {
  return !deps && isFixtureMode() ? [...sampleTickers] : listTickers((deps ?? liveDeps()).db);
}
