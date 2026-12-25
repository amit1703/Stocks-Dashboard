'use client';

import type { JSX } from 'react';
import { useWatchlistItems } from '@/src/ui/shell/useWatchlistItems';
import { HomeInvestors } from './HomeInvestors';
import { HomeNews } from './HomeNews';
import { HomeSetups } from './HomeSetups';
import { Movers, Reports } from './HomeWatchlist';
import { Welcome } from './Welcome';

/**
 * The home page: what happened today in the largest words, then a few lines of every other screen, side by side on a
 * wide screen. Each part loads on its own, first from what is stored, so none waits for another.
 * Nothing here asks the AI model for anything: it shows what the other screens had it write.
 */
export function HomeView(): JSX.Element {
  const watchlist = useWatchlistItems();
  const items = watchlist.items ?? [];
  return (
    <>
      <Welcome items={items} ready={watchlist.items !== null || watchlist.error !== null} />
      <div className="mt-10 flex flex-wrap gap-x-16 gap-y-12 md:mt-22">
        {/* The reports stand under the watchlist they belong to, and only when one is near. */}
        <div className="min-w-0 flex-[1_1_18.75rem] space-y-12">
          <Movers {...watchlist} />
          <Reports items={items} />
        </div>
        <HomeSetups className="flex-[1.35_1_23.75rem]" />
        <HomeNews className="flex-[1_1_18.75rem]" />
      </div>
      <HomeInvestors className="mt-12 md:mt-18" />
    </>
  );
}
