'use client';

import { useState, type JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { useWatchlist } from './useWatchlist';

export function WatchlistButton({ ticker }: { ticker: string }): JSX.Element {
  const t = useMessages();
  const watchlist = useWatchlist();
  const [busy, setBusy] = useState(false);
  const listed = watchlist.listed?.has(ticker) ?? false;

  async function toggle() {
    setBusy(true);
    await watchlist.toggle(ticker);
    setBusy(false);
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy || !watchlist.listed}
        onClick={toggle}
        className={`cursor-pointer rounded-[10px] border px-4 py-2 text-sm font-medium disabled:cursor-default disabled:opacity-60 ${
          listed ? 'border-line hover:border-faint' : 'border-text bg-text text-bg hover:opacity-90'
        }`}
      >
        {listed && <span aria-hidden="true">✓ </span>}{listed ? t.inWatchlist : t.addToWatchlist}
      </button>
      {watchlist.failed && <p role="alert" className="mt-1 text-sm text-warn">{t.watchlistUpdateFailed}</p>}
    </div>
  );
}
