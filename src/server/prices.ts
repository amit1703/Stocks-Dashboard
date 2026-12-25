import type { StockPrice } from '@/src/contract/types';
import { loadCandles, storedCandles, type StoredCandles } from '@/src/store/candles';
import type { FetchInterval } from '@/src/technical/types';
import { once } from './cached';
import type { LiveDeps } from './live';

export const YEAR_BARS = 252;
const TREND_BARS = 63; // three months

/** trend: the closing prices of the last three months, oldest first. */
export interface Quote extends StockPrice { trend: number[] }

/** Requests at the same time share one load. */
export const candlesOf = ({ db, candleSources, now }: LiveDeps, symbol: string, interval: FetchInterval) =>
  once(db, `candles/${symbol}:${interval}`, () => loadCandles(db, candleSources, symbol, interval, now()));

/** The one price of a stock on the whole site: the last close of its daily candles, which is the latest price while the market is open. */
export function priceOf({ candles, source }: StoredCandles): StockPrice {
  const last = candles[candles.length - 1];
  const before = candles.at(-2);
  const year = candles.slice(-YEAR_BARS);
  return {
    value: last.c,
    currency: 'USD', // the sources are asked for US listings
    asOf: new Date(last.t * 1000).toISOString(),
    source,
    change: before ? last.c / before.c - 1 : null,
    high52w: Math.max(...year.map((bar) => bar.h)),
    low52w: Math.min(...year.map((bar) => bar.l)),
  };
}

export const quoteOf = (stored: StoredCandles): Quote =>
  ({ ...priceOf(stored), trend: stored.candles.slice(-TREND_BARS).map((bar) => bar.c) });

/** The price from the last time it was loaded, without fetching anything. */
export function storedQuote({ db }: LiveDeps, symbol: string): Quote | null {
  const stored = storedCandles(db, symbol, '1d');
  return stored && quoteOf(stored);
}
