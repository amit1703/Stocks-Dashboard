'use client';

import { useState, type JSX } from 'react';
import type { WatchlistItem } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { useStored } from '@/src/ui/technical/useStored';
import { LoadingRows } from './LoadingRows';
import { LABEL } from './type';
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
      {/* The name of the screen is its only title, and it is small: the rows are what the screen is for. */}
      <div className={`flex min-h-5 flex-wrap gap-x-1.5 ${LABEL}`}>
        <h1 id="watchlist-heading">{t.watchlist}</h1>
        {items && items.length > 0 && (
          <span role="status" className="font-normal tracking-normal">
            <span aria-hidden="true">· </span>{updating ? t.watchlistUpdating : pricesDay && t.watchlistPrices(formatDay(pricesDay, lang))}
          </span>
        )}
      </div>
      {!items && !error && <LoadingRows className="mt-5 border-b border-line md:mt-7" />}
      {error && <p role="alert" className="mt-6 text-warn">{error}</p>}
      {items?.length === 0 && <p className="mt-6 text-lg text-muted">{t.watchlistEmpty}</p>}
      {shown.length > 1 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 md:mt-7">
          <Segmented label={t.sortBy} options={SORTS.map((value) => ({ value, label: t.sorts[value] }))} value={sort ?? 'mine'} onChange={setSort} />
          {canOrder && (
            <button type="button" onClick={() => setOrdering(!ordering)} className="cursor-pointer py-2 text-sm text-muted hover:text-text">
              {ordering ? t.orderDone : t.changeOrder}
            </button>
          )}
        </div>
      )}
      {shown.length > 0 && (
        <ul className={`border-b border-line ${shown.length > 1 ? 'mt-3' : 'mt-5 md:mt-7'}`}>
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
    </section>
  );
}
