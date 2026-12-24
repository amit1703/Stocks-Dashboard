import { loadSamplePage } from '@/fixtures';
import type { WatchlistItem } from '@/src/contract/types';

// In memory until the integration stage connects the store: changes are lost on restart.
const tickers = new Set(['NVDA', 'NBIS']);

export async function listWatchlist(): Promise<WatchlistItem[]> {
  return [...tickers].map((ticker) => {
    const page = loadSamplePage(ticker);
    return {
      ticker,
      name: page?.company.name ?? ticker,
      price: page?.price?.value ?? null,
      revenueGrowthYoY: page?.quarterly.tiles.find((t) => t.id === 'revenueGrowthYoY')?.value ?? null,
    };
  });
}

export async function addToWatchlist(ticker: string): Promise<void> {
  tickers.add(ticker.toUpperCase());
}

export async function removeFromWatchlist(ticker: string): Promise<void> {
  tickers.delete(ticker.toUpperCase());
}
