import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { Ltr } from '@/src/i18n/Ltr';
import { TRAIL_ROW } from './TrailList';
import type { Watchlist } from './useWatchlist';
import { WatchlistToggle } from './WatchlistToggle';

interface Props {
  href: string; ticker: string; name: string;
  chart: ReactNode;      // fills the width and height it is given
  children: ReactNode;   // what there is to say about the stock
  figure: ReactNode; figureNote: ReactNode;
  watchlist: Watchlist;
}

/**
 * A stock in a list, between two thin lines like a row of the watchlist: name, text, small chart and figure on one line. Where the row is
 * narrow, which depends on the row and not on the screen, the figure stands beside the name, and the rest is below.
 * The button that adds the stock to the watchlist stands over the row, because a link cannot hold a button.
 * The row stands in a TrailList, which draws the soft surface under the pointer.
 */
export function StockRow({ href, ticker, name, chart, children, figure, figureNote, watchlist }: Props): JSX.Element {
  return (
    <li className="@container relative border-t border-line">
      <Link
        href={href} {...TRAIL_ROW}
        className="-mx-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 rounded-xl px-3 py-5 @3xl:grid-cols-[11rem_minmax(0,1fr)_13rem_7rem] @3xl:gap-x-10 @3xl:pe-16"
      >
        <span className="min-w-0">
          <Ltr className="block text-[21px] leading-tight font-medium rtl:text-right">{ticker}</Ltr>
          {name !== ticker && <Ltr className="mt-0.5 block truncate text-[13px] text-muted rtl:text-right">{name}</Ltr>}
        </span>
        <span className="pe-12 text-end @3xl:order-last @3xl:pe-0">
          <span className="block text-[17px] leading-tight font-medium">{figure}</span>
          <span className="block text-[15px] font-semibold">{figureNote}</span>
        </span>
        <span className="col-span-2 @3xl:col-span-1">{children}</span>
        <span className="col-span-2 block h-14 @3xl:col-span-1">{chart}</span>
      </Link>
      <WatchlistToggle ticker={ticker} watchlist={watchlist} className="absolute -end-1 top-4 @3xl:top-1/2 @3xl:-translate-y-1/2" />
    </li>
  );
}
