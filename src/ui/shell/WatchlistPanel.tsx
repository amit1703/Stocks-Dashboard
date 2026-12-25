'use client';

import Link from 'next/link';
import { useEffect, useState, type JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import type { WatchlistItem } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { stockPath, technicalPath } from './paths';
import { Sparkline } from './Sparkline';
import { fetchWatchlist, removeTicker } from './watchlistApi';

function growthColour(growth: number | null): string {
  if (!growth) return 'text-muted';
  return growth > 0 ? 'text-pos' : 'text-neg';
}

export function WatchlistPanel(): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const { nav } = t.technical.shell;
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
      <h1 id="watchlist-heading" className="text-5xl font-semibold tracking-tight sm:text-6xl">{t.watchlist}</h1>
      <p className="mt-3 max-w-[60ch] text-muted">{t.watchlistIntro}</p>
      <div className="mt-8">
        {error && <p role="alert" className="py-4 text-warn">{error.removing ? t.watchlistRemoveFailed(error.removing) : t.watchlistFailed}</p>}
        {!items && !error && <p className="py-6 text-muted">{t.loading}</p>}
        {items?.length === 0 && (
          <p className="py-6 text-lg">{t.watchlistEmpty}</p>
        )}
        {items && items.length > 0 && (
          <ul className="-mx-4">
            {items.map((item) => (
              <li key={item.ticker} className="group @container flex items-start rounded-3xl px-4 hover:bg-panel">
                <div className="min-w-0 flex-1 py-6">
                  <Link href={stockPath(item.ticker)} className="flex flex-wrap items-start gap-x-6 gap-y-3 @lg:items-center">
                    <span className="min-w-0 flex-1 basis-full @lg:basis-64">
                      <span dir="ltr" className="block text-2xl leading-tight font-medium @2xl:text-[1.75rem] rtl:text-right">{item.name}</span>
                      <span className="mt-0.5 block text-sm text-muted">
                        <Ltr>{item.ticker}</Ltr>
                        {item.period && <>{' · '}{t.watchlistResults(item.period, formatValue(item.revenue ?? null, 'currency', item.currency))}</>}
                      </span>
                    </span>
                    {/* The line shows only where the row has room for it, which depends on the row and not on the screen. */}
                    <span className="hidden @3xl:block">
                      <Sparkline values={item.revenueTrend ?? []} label={t.revenueTrend} />
                    </span>
                    <span className="flex-1 @lg:w-24 @lg:flex-none @lg:text-end">
                      <span className="block text-xl font-medium"><Ltr>{formatValue(item.price, 'perShare', 'USD')}</Ltr></span>
                      <span className="block text-xs text-muted">{item.priceAsOf ? formatDay(item.priceAsOf, lang) : t.price}</span>
                    </span>
                    <span className="flex-1 @lg:w-36 @lg:flex-none @lg:text-end">
                      <span className="block text-2xl font-semibold @2xl:text-[1.75rem]">
                        <Ltr className={growthColour(item.revenueGrowthYoY)}>{formatChange(item.revenueGrowthYoY, 'pct')}</Ltr>
                      </span>
                      <span className="block text-xs text-muted">{t.revenueGrowth}</span>
                    </span>
                  </Link>
                  <div className="mt-4 flex gap-2">
                    {[{ name: nav.fundamentals, href: stockPath(item.ticker) }, { name: nav.technical, href: technicalPath(item.ticker) }].map(({ name, href }) => (
                      <Link
                        key={href} href={href} aria-label={`${name} ${item.ticker}`}
                        className="flex min-h-10 flex-1 items-center justify-center rounded-full bg-panel px-5 text-sm font-medium group-hover:bg-panel-border hover:ring-1 hover:ring-rule @lg:flex-none"
                      >
                        {name}
                      </Link>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={t.watchlistRemove(item.ticker)}
                  onClick={() => remove(item.ticker)}
                  className="ms-2 mt-6 flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-xl text-muted hover:bg-panel-border hover:text-text"
                >
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
