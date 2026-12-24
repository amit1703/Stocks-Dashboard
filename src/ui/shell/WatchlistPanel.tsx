'use client';

import Link from 'next/link';
import { useEffect, useState, type JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import type { WatchlistItem } from '@/src/contract/types';
import { stockPath } from './paths';
import { fetchWatchlist, removeTicker } from './watchlistApi';

const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function growthColour(growth: number | null): string {
  if (!growth) return 'text-muted';
  return growth > 0 ? 'text-pos' : 'text-neg';
}

export function WatchlistPanel(): JSX.Element {
  const [items, setItems] = useState<WatchlistItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchWatchlist().then(
      (list) => { if (active) setItems(list); },
      () => { if (active) setError('Could not load your watchlist. Reload the page to try again.'); },
    );
    return () => { active = false; };
  }, []);

  async function remove(ticker: string) {
    setError(null);
    try {
      await removeTicker(ticker);
      setItems((list) => list?.filter((item) => item.ticker !== ticker) ?? null);
    } catch {
      setError(`Could not remove ${ticker}. Try again.`);
    }
  }

  return (
    <section aria-labelledby="watchlist-heading" className="rounded-sm border border-panel-border bg-panel">
      <h2 id="watchlist-heading" className="border-b border-panel-border px-4 py-3 font-semibold">Watchlist</h2>
      {error && <p role="alert" className="px-4 py-3 text-warn">{error}</p>}
      {!items && !error && <p className="px-4 py-6 text-muted">Loading…</p>}
      {items?.length === 0 && (
        <p className="px-4 py-6 text-muted">Your watchlist is empty. Search for a company to add it.</p>
      )}
      {items && items.length > 0 && (
        <ul className="divide-y divide-panel-border">
          {items.map((item) => (
            <li key={item.ticker} className="flex items-center">
              <Link
                href={stockPath(item.ticker)}
                className="flex min-w-0 flex-1 items-center gap-2 py-3 sm:gap-4 pl-4 hover:bg-accent/5"
              >
                <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
                  <span className="block font-semibold sm:w-20 sm:shrink-0">{item.ticker}</span>
                  <span className="block text-sm text-muted sm:truncate">{item.name}</span>
                </span>
                <span className="w-20 shrink-0 text-right sm:w-28">
                  {formatValue(item.price, 'perShare', 'USD')}
                  {item.priceAsOf && <span className="block text-xs text-muted">{DAY.format(new Date(item.priceAsOf))}</span>}
                </span>
                <span className="w-24 shrink-0 text-right sm:w-36">
                  <span className={growthColour(item.revenueGrowthYoY)}>{formatChange(item.revenueGrowthYoY, 'pct')}</span>
                  <span className="block text-xs text-muted">revenue YoY</span>
                </span>
              </Link>
              <button
                type="button"
                aria-label={`Remove ${item.ticker} from watchlist`}
                onClick={() => remove(item.ticker)}
                className="mx-1 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-sm text-xl text-muted hover:text-neg"
              >
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
