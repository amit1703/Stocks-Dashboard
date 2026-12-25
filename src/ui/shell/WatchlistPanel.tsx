'use client';

import { useEffect, useRef, useState, type JSX } from 'react';
import type { WatchlistItem } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { useStored } from '@/src/ui/technical/useStored';
import { Segmented } from './ViewControls';
import { fetchWatchlist, onWatchlistChange, refreshWatchlist, removeTicker, saveOrder } from './watchlistApi';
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
  const [items, setItems] = useState<WatchlistItem[] | null>(null);
  const [updating, setUpdating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sort, setSort] = useStored('watchlist-sort', parseSort);
  const [ordering, setOrdering] = useState(false);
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
        if (active) setError(stored ? t.watchlistPricesFailed : t.watchlistFailed);
      } finally {
        if (active) setUpdating(false);
      }
    }
    void load();
    return () => { active = false; };
    // The texts change only with the language, which loads the page again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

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

  const pricesDay = items?.reduce<string | null>((newest, { price }) => (price && (!newest || price.asOf > newest) ? price.asOf : newest), null) ?? null;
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
          <ul className="-mx-4 mt-2">
            {shown.map((item, i) => (
              <WatchlistRow
                key={item.ticker} item={item} pricesDay={pricesDay} onRemove={() => remove(item.ticker)}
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
