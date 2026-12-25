import type { WatchlistItem } from '@/src/contract/types';

const URL = '/api/watchlist';

type Listener = (ticker: string, isListed: boolean) => void;
const listeners = new Set<Listener>();

/** Calls the listener after every change made on this page. Returns the function that stops it. */
export function onWatchlistChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const tell: Listener = (ticker, isListed) => listeners.forEach((listener) => listener(ticker, isListed));

async function send(url: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`Watchlist request failed with status ${response.status}`);
  return response;
}

export async function fetchWatchlist(): Promise<WatchlistItem[]> {
  return (await send(URL)).json();
}

/** The same list, after the server loaded the prices and report dates that are too old. */
export async function refreshWatchlist(): Promise<WatchlistItem[]> {
  return (await send(`${URL}?refresh=1`)).json();
}

export async function saveOrder(tickers: string[]): Promise<void> {
  await send(URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tickers }),
  });
}

/** Only which stocks are listed, without their figures. */
export async function fetchTickers(): Promise<string[]> {
  return (await send(`${URL}/tickers`)).json();
}

export async function addTicker(ticker: string): Promise<void> {
  await send(URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticker }),
  });
  tell(ticker, true);
}

export async function removeTicker(ticker: string): Promise<void> {
  await send(`${URL}?ticker=${encodeURIComponent(ticker)}`, { method: 'DELETE' });
  tell(ticker, false);
}
