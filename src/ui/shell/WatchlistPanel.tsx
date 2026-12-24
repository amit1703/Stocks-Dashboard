'use client';

import Link from 'next/link';
import { useEffect, useState, type JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import type { WatchlistItem } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { stockPath } from './paths';
import { fetchWatchlist, removeTicker } from './watchlistApi';

function growthColour(growth: number | null): string {
  if (!growth) return 'text-muted';
  return growth > 0 ? 'text-pos' : 'text-neg';
}

export function WatchlistPanel(): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const [items, setItems] = useState<WatchlistItem[] | null>(null);
  const [error, setError] = useState<{ removing?: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetchWatchlist().then(
      (list) => { if (active) setItems(list); },
      () => { if (active) setError({}); },
    );
    return () => { active = false; };
  }, []);

  async function remove(ticker: string) {
    setError(null);
    try {
      await removeTicker(ticker);
      setItems((list) => list?.filter((item) => item.ticker !== ticker) ?? null);
    } catch {
      setError({ removing: ticker });
    }
  }

  return (
    <section aria-labelledby="watchlist-heading">
      <h1 id="watchlist-heading" className="font-serif text-4xl font-medium sm:text-5xl">{t.watchlist}</h1>
      <p className="mt-2 max-w-[60ch] text-muted">{t.watchlistIntro}</p>
      <div className="mt-8 border-t-2 border-rule">
        {error && <p role="alert" className="py-4 text-warn">{error.removing ? t.watchlistRemoveFailed(error.removing) : t.watchlistFailed}</p>}
        {!items && !error && <p className="py-6 text-muted">{t.loading}</p>}
        {items?.length === 0 && (
          <p className="py-6 text-lg">{t.watchlistEmpty}</p>
        )}
        {items && items.length > 0 && (
          <>
            {/* Wide enough for columns, the names of the numbers move from the rows to one line above them. */}
            <div aria-hidden="true" className="hidden border-b border-panel-border py-2 pe-12 text-sm text-muted sm:flex">
              <span className="flex-1">{t.company}</span>
              <span className="w-32 text-end">{t.price}</span>
              <span className="w-48 text-end">{t.revenueGrowth}</span>
            </div>
            <ul className="divide-y divide-panel-border border-b border-panel-border">
              {items.map((item) => (
                <li key={item.ticker} className="flex items-center hover:bg-panel">
                  <Link href={stockPath(item.ticker)} className="flex min-w-0 flex-1 flex-wrap items-start gap-y-3 sm:items-center py-5">
                    <span className="min-w-0 flex-1 basis-full sm:basis-0">
                      <span dir="ltr" className="block font-serif text-2xl font-medium sm:truncate rtl:text-right">{item.name}</span>
                      <span className="block text-sm text-muted">{item.ticker}</span>
                    </span>
                    <span className="w-1/2 sm:w-32 sm:text-end">
                      <span className="block text-sm text-muted sm:sr-only">{t.price}</span>
                      <span className="block text-xl font-medium"><Ltr>{formatValue(item.price, 'perShare', 'USD')}</Ltr></span>
                      {item.priceAsOf && <span className="block text-xs text-muted">{formatDay(item.priceAsOf, lang)}</span>}
                    </span>
                    <span className="w-1/2 sm:w-48 sm:text-end">
                      <span className="block text-sm text-muted sm:sr-only">{t.revenueGrowth}</span>
                      <span className="block text-xl font-medium sm:text-2xl">
                        <Ltr className={growthColour(item.revenueGrowthYoY)}>{formatChange(item.revenueGrowthYoY, 'pct')}</Ltr>
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label={t.watchlistRemove(item.ticker)}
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
