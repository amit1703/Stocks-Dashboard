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
    <section aria-labelledby="watchlist-heading">
      <h1 id="watchlist-heading" className="font-serif text-4xl font-medium sm:text-5xl">Watchlist</h1>
      <p className="mt-2 max-w-[60ch] text-muted">
        The companies you follow, with the growth of their latest reported results. Open one to see its numbers
        quarter by quarter.
      </p>
      <div className="mt-8 border-t-2 border-rule">
        {error && <p role="alert" className="py-4 text-warn">{error}</p>}
        {!items && !error && <p className="py-6 text-muted">Loading…</p>}
        {items?.length === 0 && (
          <p className="py-6 text-lg">Your watchlist is empty. Search for a company to add it.</p>
        )}
        {items && items.length > 0 && (
          <>
            {/* Wide enough for columns, the names of the numbers move from the rows to one line above them. */}
            <div aria-hidden="true" className="hidden border-b border-panel-border py-2 pe-12 text-sm text-muted sm:flex">
              <span className="flex-1">Company</span>
              <span className="w-32 text-end">Price</span>
              <span className="w-48 text-end">Revenue growth YoY</span>
            </div>
            <ul className="divide-y divide-panel-border border-b border-panel-border">
              {items.map((item) => (
                <li key={item.ticker} className="flex items-center hover:bg-panel">
                  <Link href={stockPath(item.ticker)} className="flex min-w-0 flex-1 flex-wrap items-start gap-y-3 sm:items-center py-5">
                    <span className="min-w-0 flex-1 basis-full sm:basis-0">
                      <span className="block font-serif text-2xl font-medium sm:truncate">{item.name}</span>
                      <span className="block text-sm text-muted">{item.ticker}</span>
                    </span>
                    <span className="w-1/2 sm:w-32 sm:text-end">
                      <span className="block text-sm text-muted sm:sr-only">Price</span>
                      <span className="block text-xl font-medium">{formatValue(item.price, 'perShare', 'USD')}</span>
                      {item.priceAsOf && <span className="block text-xs text-muted">{DAY.format(new Date(item.priceAsOf))}</span>}
                    </span>
                    <span className="w-1/2 sm:w-48 sm:text-end">
                      <span className="block text-sm text-muted sm:sr-only">Revenue growth YoY</span>
                      <span className={`block text-xl font-medium sm:text-2xl ${growthColour(item.revenueGrowthYoY)}`}>
                        {formatChange(item.revenueGrowthYoY, 'pct')}
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label={`Remove ${item.ticker} from watchlist`}
                    onClick={() => remove(item.ticker)}
                    className="ms-2 flex size-10 shrink-0 cursor-pointer items-center justify-center text-xl text-muted hover:text-text"
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
