import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { WatchlistItem } from '@/src/contract/types';
import { fetchWatchlist, onWatchlistChange, refreshWatchlist } from './watchlistApi';

/** The day of the newest price in the list. */
export const newestPriceDay = (items: WatchlistItem[]): string | null =>
  items.reduce<string | null>((newest, { price }) => (price && (!newest || price.asOf > newest) ? price.asOf : newest), null);

interface Items {
  items: WatchlistItem[] | null;
  setItems: Dispatch<SetStateAction<WatchlistItem[] | null>>;
  updating: boolean;
  error: 'list' | 'prices' | null;   // what could not be loaded: everything, or only new prices
}

/** The watchlist with its figures: what is stored shows at once, and new prices replace it. */
export function useWatchlistItems(): Items {
  const [items, setItems] = useState<WatchlistItem[] | null>(null);
  const [updating, setUpdating] = useState(true);
  const [error, setError] = useState<Items['error']>(null);
  const [version, setVersion] = useState(0);
  const removed = useRef(new Set<string>());

  // Companies are also added and removed from the search box in the top bar.
  useEffect(() => onWatchlistChange((ticker, isListed) => {
    if (isListed) {
      removed.current.delete(ticker);
      setVersion((n) => n + 1);
    } else {
      removed.current.add(ticker);
      setItems((list) => list?.filter((item) => item.ticker !== ticker) ?? null);
    }
  }), []);

  useEffect(() => {
    let active = true;
    // The update may have started before a company was removed.
    const show = (list: WatchlistItem[]) => setItems(list.filter(({ ticker }) => !removed.current.has(ticker)));
    async function load() {
      setUpdating(true);
      setError(null);
      const stored = await fetchWatchlist().catch(() => null);
      if (active && stored) show(stored);
      try {
        const updated = await refreshWatchlist();
        if (active) show(updated);
      } catch {
        if (active) setError(stored ? 'prices' : 'list');
      } finally {
        if (active) setUpdating(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [version]);

  return { items, setItems, updating, error };
}
