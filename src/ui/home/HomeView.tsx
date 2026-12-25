'use client';

import type { JSX } from 'react';
import { useWatchlistItems } from '@/src/ui/shell/useWatchlistItems';
import { HomeInvestors } from './HomeInvestors';
import { HomeNews } from './HomeNews';
import { HomeSetups } from './HomeSetups';
import { Movers, Reports } from './HomeWatchlist';
import { nearReports } from './today';
import { Welcome } from './Welcome';

/**
 * The home page. Each part loads on its own, first from what is stored, so none waits for another.
 * Nothing here asks the AI model for anything: it shows what the other screens had it write.
 */
export function HomeView(): JSX.Element {
  const watchlist = useWatchlistItems();
  const items = watchlist.items ?? [];
  return (
    <>
      <Welcome items={items} />
      <div className="mt-16 grid grid-cols-1 gap-x-20 gap-y-14 lg:grid-cols-2">
        <Movers {...watchlist} />
        <Reports items={items} />
        <HomeSetups />
        <HomeInvestors />
        {/* The fifth part takes the whole width, and the fourth stands beside the third. */}
        <HomeNews wide={nearReports(items).length > 0} />
      </div>
    </>
  );
}
