import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { Ltr } from '@/src/i18n/Ltr';

/** A stock on the opening view of Fundamentals and of Technical: what it is, one figure, and what makes it interesting. */
export function StockTile({ href, ticker, name, figure, note, children }: {
  href: string; ticker: string; name: string; figure: ReactNode; note: ReactNode; children: ReactNode;
}): JSX.Element {
  return (
    <Link href={href} className="-mx-4 block rounded-3xl p-4 hover:bg-panel">
      <span className="flex items-start justify-between gap-4">
        <span className="min-w-0">
          <Ltr className="block text-2xl leading-tight font-medium rtl:text-right">{ticker}</Ltr>
          {name !== ticker && <Ltr className="block truncate text-sm text-muted rtl:text-right">{name}</Ltr>}
        </span>
        <span className="shrink-0 text-end">
          <span className="block text-xl leading-tight font-medium">{figure}</span>
          <span className="block text-sm">{note}</span>
        </span>
      </span>
      {children}
    </Link>
  );
}
