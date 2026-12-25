'use client';

import { useEffect, useState } from 'react';
import { addTicker, fetchTickers, onWatchlistChange, removeTicker } from './watchlistApi';

export interface Watchlist {
  /** null until it is known, and then a stock is neither marked nor offered. */
  listed: ReadonlySet<string> | null;
  failed: string | null;   // the stock whose last change was not saved
  toggle: (ticker: string) => Promise<void>;
}

/** Which stocks are in the watchlist, for a list that marks them. `active` false waits with the request. */
export function useWatchlist(active = true): Watchlist {
  const [listed, setListed] = useState<ReadonlySet<string> | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    if (!active) return;
    let current = true;
    fetchTickers().then(
      (tickers) => { if (current) setListed(new Set(tickers)); },
      // The buttons still work: adding a stock twice is harmless.
      () => { if (current) setListed((before) => before ?? new Set()); },
    );
    return () => { current = false; };
  }, [active]);

  useEffect(() => onWatchlistChange((ticker, isListed) => setListed((before) => {
    if (!before) return before;
    const after = new Set(before);
    if (isListed) after.add(ticker);
    else after.delete(ticker);
    return after;
  })), []);

  async function toggle(ticker: string) {
    setFailed(null);
    try {
      await (listed?.has(ticker) ? removeTicker(ticker) : addTicker(ticker));
    } catch {
      setFailed(ticker);
    }
  }

  return { listed, failed, toggle };
}
