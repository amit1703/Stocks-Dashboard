'use client';

import { useState, type JSX } from 'react';
import type { WatchlistItem } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { useStored } from '@/src/ui/technical/useStored';
import { Segmented } from './ViewControls';
import { useOwnSetups } from './useOwnSetups';
import { newestPriceDay, useWatchlistItems } from './useWatchlistItems';
import { removeTicker, saveOrder } from './watchlistApi';
import { WatchlistRow } from './WatchlistRow';

const SORTS = ['mine', 'change', 'report'] as const;
type Sort = typeof SORTS[number];
const parseSort = (stored: unknown): Sort => SORTS.find((sort) => sort === stored) ?? 'mine';

/** Companies without the figure come last. */
function sorted(items: WatchlistItem[], sort: Sort): WatchlistItem[] {
  if (sort === 'change') return [...items].sort((a, b) => (b.price?.change ?? -Infinity) - (a.price?.change ?? -Infinity) || 0);
  if (sort === 'report') return [...items].sort((a, b) => (a.nextReport?.date ?? '9999').localeCompare(b.nextReport?.date ?? '9999'));
  return items;
}

export function WatchlistPanel(): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const { items, setItems, updating, error: loadError } = useWatchlistItems();
  const setups = useOwnSetups(!updating);
  const [saveError, setError] = useState<string | null>(null);
  const [sort, setSort] = useStored('watchlist-sort', parseSort);
  const [ordering, setOrdering] = useState(false);
  const error = saveError ?? (loadError && (loadError === 'prices' ? t.watchlistPricesFailed : t.watchlistFailed));

  async function remove(ticker: string) {
    setError(null);
    try {
      await removeTicker(ticker);
    } catch {
      setError(t.watchlistRemoveFailed(ticker));
    }
  }

  async function swap(index: number, other: number) {
    if (!items) return;
    const next = [...items];
    [next[index], next[other]] = [next[other], next[index]];
    setError(null);
    setItems(next);
    await saveOrder(next.map((item) => item.ticker)).catch(() => {
      setItems(items);
      setError(t.orderFailed);
    });
  }

  const pricesDay = newestPriceDay(items ?? []);
  const shown = sorted(items ?? [], sort ?? 'mine');
  const canOrder = sort === 'mine' && shown.length > 1;

  return (
    <section aria-labelledby="watchlist-heading">
      <h1 id="watchlist-heading" className="text-5xl font-semibold tracking-tight sm:text-6xl">{t.watchlist}</h1>
      <p className="mt-3 max-w-[60ch] text-muted">{t.watchlistIntro}</p>
      {shown.length > 1 && (
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Segmented label={t.sortBy} options={SORTS.map((value) => ({ value, label: t.sorts[value] }))} value={sort ?? 'mine'} onChange={setSort} />
          {canOrder && (
            <button type="button" onClick={() => setOrdering(!ordering)} className="cursor-pointer py-2 text-sm text-muted underline hover:text-text">
              {ordering ? t.orderDone : t.changeOrder}
            </button>
          )}
        </div>
      )}
      <div className="mt-4">
        {items && items.length > 0 && (
          <p role="status" className="min-h-5 text-sm text-muted">{updating ? t.watchlistUpdating : pricesDay && t.watchlistPrices(formatDay(pricesDay, lang))}</p>
        )}
        {error && <p role="alert" className="py-4 text-warn">{error}</p>}
        {!items && !error && <p className="py-6 text-muted">{t.loading}</p>}
        {items?.length === 0 && <p className="py-6 text-lg">{t.watchlistEmpty}</p>}
        {shown.length > 0 && (
          <ul className={`-mx-4 mt-2 ${canOrder && ordering ? '' : 'gap-x-12 xl:grid xl:grid-cols-2'}`}>
            {shown.map((item, i) => (
              <WatchlistRow
                key={item.ticker} item={item} setup={setups[item.ticker]} pricesDay={pricesDay} onRemove={() => remove(item.ticker)}
                move={canOrder && ordering ? {
                  up: i > 0 ? () => swap(i, i - 1) : undefined,
                  down: i < shown.length - 1 ? () => swap(i, i + 1) : undefined,
                } : undefined}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
