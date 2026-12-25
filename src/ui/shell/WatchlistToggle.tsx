'use client';

import type { JSX, MouseEvent } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import type { Watchlist } from './useWatchlist';

interface Props { ticker: string; watchlist: Watchlist; className?: string; onMouseDown?: (event: MouseEvent) => void; }

/** Marks a stock of the watchlist with a check, and adds another with a plus. */
export function WatchlistToggle({ ticker, watchlist: { listed, failed, toggle }, className = '', onMouseDown }: Props): JSX.Element | null {
  const t = useMessages();
  if (!listed) return null;
  const isListed = listed.has(ticker);
  const label = isListed ? t.watchlistRemove(ticker) : t.watchlistAdd(ticker);
  const hasFailed = failed === ticker;
  return (
    <span className={className}>
      <button
        type="button" aria-pressed={isListed} aria-label={label} title={hasFailed ? t.watchlistUpdateFailed : label}
        onClick={() => void toggle(ticker)} onMouseDown={onMouseDown}
        className={`flex size-11 cursor-pointer items-center justify-center rounded-full text-xl hover:bg-panel-border hover:text-text ${
          hasFailed ? 'text-warn' : isListed ? 'text-pos' : 'text-muted'}`}
      >
        <span aria-hidden="true">{hasFailed ? '!' : isListed ? '✓' : '+'}</span>
      </button>
      {hasFailed && <span role="alert" className="sr-only">{t.watchlistUpdateFailed}</span>}
    </span>
  );
}
