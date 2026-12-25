import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { Ltr } from '@/src/i18n/Ltr';

interface Props {
  href: string; ticker: string; name: string;
  chart: ReactNode;      // fills the width and height it is given
  children: ReactNode;   // what there is to say about the stock
  figure: ReactNode; figureNote: ReactNode;
}

/**
 * A stock in a list, like a row of the watchlist: name, text, small chart and figure on one line. Where the row is
 * narrow, which depends on the row and not on the screen, the figure stands beside the name, and the rest is below.
 */
export function StockRow({ href, ticker, name, chart, children, figure, figureNote }: Props): JSX.Element {
  return (
    <li className="@container rounded-3xl px-4 hover:bg-panel">
      <Link
        href={href}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 py-5 @3xl:grid-cols-[11rem_minmax(0,1fr)_13rem_7rem] @3xl:gap-x-10"
      >
        <span className="min-w-0">
          <Ltr className="block text-2xl leading-tight font-medium rtl:text-right">{ticker}</Ltr>
          {name !== ticker && <Ltr className="block truncate text-sm text-muted rtl:text-right">{name}</Ltr>}
        </span>
        <span className="text-end @3xl:order-last">
          <span className="block text-xl leading-tight font-medium">{figure}</span>
          <span className="block text-sm">{figureNote}</span>
        </span>
        <span className="col-span-2 @3xl:col-span-1">{children}</span>
        <span className="col-span-2 block h-14 @3xl:col-span-1">{chart}</span>
      </Link>
    </li>
  );
}
