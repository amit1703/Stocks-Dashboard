'use client';

import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { MarketLine } from '@/src/ui/shell/MarketLine';
import { useWatchlistItems } from '@/src/ui/shell/useWatchlistItems';
import { HomeInvestors } from './HomeInvestors';
import { HomeNews } from './HomeNews';
import { HomeSetups } from './HomeSetups';
import { Movers, Reports } from './HomeWatchlist';

/**
 * The home page. Each part loads on its own, first from what is stored, so none waits for another.
 * Nothing here asks the AI model for anything: it shows what the other screens had it write.
 */
export function HomeView(): JSX.Element {
  const t = useMessages();
  const watchlist = useWatchlistItems();
  return (
    <>
      <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">{t.home.title}</h1>
      <div className="mt-5"><MarketLine /></div>
      <div className="mt-12 grid grid-cols-1 gap-x-20 gap-y-14 lg:grid-cols-2">
        <Movers {...watchlist} />
        <Reports {...watchlist} />
        <HomeInvestors />
        <HomeSetups />
        <HomeNews className="lg:col-span-2" />
      </div>
    </>
  );
}
