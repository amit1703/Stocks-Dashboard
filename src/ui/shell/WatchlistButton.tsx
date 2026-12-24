'use client';

import { useEffect, useState, type JSX } from 'react';
import { addTicker, fetchWatchlist, removeTicker } from './watchlistApi';

export function WatchlistButton({ ticker }: { ticker: string }): JSX.Element {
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
        className={`cursor-pointer rounded-lg border px-4 py-2 text-sm font-medium disabled:cursor-default disabled:opacity-60 ${
          listed ? 'border-accent bg-accent/15 text-accent' : 'border-panel-border bg-panel hover:border-accent'
        }`}
      >
        {listed ? 'In watchlist' : 'Add to watchlist'}
      </button>
      {failed && <p role="alert" className="mt-1 text-sm text-warn">Could not update the watchlist. Try again.</p>}
    </div>
  );
}
