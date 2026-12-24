'use client';

import { useEffect, useState, type JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { addTicker, fetchWatchlist, removeTicker } from './watchlistApi';

export function WatchlistButton({ ticker }: { ticker: string }): JSX.Element {
  const t = useMessages();
  const [listed, setListed] = useState(false);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setBusy(true);
    fetchWatchlist()
      .then(
        (items) => { if (active) setListed(items.some((item) => item.ticker === ticker)); },
        // The button still works: adding a company twice is harmless.
        () => {},
      )
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [ticker]);

  async function toggle() {
    setBusy(true);
    setFailed(false);
    try {
      await (listed ? removeTicker(ticker) : addTicker(ticker));
      setListed(!listed);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy}
        onClick={toggle}
        className={`cursor-pointer rounded-full px-5 py-2 text-sm font-medium disabled:cursor-default disabled:opacity-60 ${
          listed ? 'bg-panel hover:bg-panel-border' : 'bg-text text-bg hover:opacity-90'
        }`}
      >
        {listed && <span aria-hidden="true">✓ </span>}{listed ? t.inWatchlist : t.addToWatchlist}
      </button>
      {failed && <p role="alert" className="mt-1 text-sm text-warn">{t.watchlistUpdateFailed}</p>}
    </div>
  );
}
