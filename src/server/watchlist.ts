import { loadSamplePage } from '@/fixtures';
import type { CompanyPageData, WatchlistItem } from '@/src/contract/types';
import { getCachedAnyAge } from '@/src/store/cache';
import { findTicker } from '@/src/store/tickers';
import { addTicker, listTickers, removeTicker } from '@/src/store/watchlist';
import { isFixtureMode, liveDeps, type LiveDeps } from './live';

// Only for DATA_MODE=fixtures. In memory: changes are lost on restart.
const sampleTickers = new Set(['NVDA', 'NBIS']);

const growthOf = (page: CompanyPageData): number | null => {
  // A company that reports only once a year has no quarterly growth.
  const { tiles } = page.quarterly.periods.length > 0 ? page.quarterly : page.annual;
  return tiles.find((t) => t.id === 'revenueGrowthYoY')?.value ?? null;
};

const TREND_PERIODS = 12;

function toItem(ticker: string, page: CompanyPageData | null | undefined, name?: string): WatchlistItem {
  // A company that reports only once a year is shown by its years.
  const view = page && (page.quarterly.periods.length > 0 ? page.quarterly : page.annual);
  const revenue = view?.cards.find((c) => c.id === 'revenue')?.series[0]?.points ?? [];
  const latest = revenue.findLastIndex((p) => p.value !== null);
  return {
    ticker,
    name: page?.company.name ?? name ?? ticker,
    price: page?.price?.value ?? null,
    priceAsOf: page?.price?.asOf ?? null,
    revenueGrowthYoY: page ? growthOf(page) : null,
    period: view?.periods[latest]?.label ?? null,
    revenue: revenue[latest]?.value ?? null,
    currency: page?.company.currency,
    revenueTrend: revenue.slice(Math.max(0, latest + 1 - TREND_PERIODS), latest + 1).map((p) => p.value),
  };
}

/** Shows what is stored from the last visit to each company, and never fetches anything. */
export async function listWatchlist(deps?: LiveDeps): Promise<WatchlistItem[]> {
  if (!deps && isFixtureMode()) return [...sampleTickers].map((ticker) => toItem(ticker, loadSamplePage(ticker)));
  const { db } = deps ?? liveDeps();
  return listTickers(db).map((ticker) =>
    toItem(ticker, getCachedAnyAge<CompanyPageData>(db, 'page', ticker)?.body, findTicker(db, ticker)?.name));
}

export async function addToWatchlist(ticker: string, deps?: LiveDeps): Promise<void> {
  if (!deps && isFixtureMode()) sampleTickers.add(ticker.toUpperCase());
  else addTicker((deps ?? liveDeps()).db, ticker);
}

export async function removeFromWatchlist(ticker: string, deps?: LiveDeps): Promise<void> {
  if (!deps && isFixtureMode()) sampleTickers.delete(ticker.toUpperCase());
  else removeTicker((deps ?? liveDeps()).db, ticker);
}

export function listWatchlistTickers(deps?: LiveDeps): string[] {
  return !deps && isFixtureMode() ? [...sampleTickers] : listTickers((deps ?? liveDeps()).db);
}
