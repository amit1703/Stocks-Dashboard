'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { stockPath, technicalPath } from './paths';

/** The stock that an address is about. /technical/learn/… explains a drawing and belongs to no stock. */
function tickerOf(pathname: string): string | null {
  const [, screen, ticker] = pathname.split('/');
  const isStock = (screen === 'stock' && ticker) || (screen === 'technical' && ticker && ticker !== 'learn');
  return isStock ? decodeURIComponent(ticker) : null;
}

/** The screens of the site, in the top bar. Fundamentals and Technical keep the stock that is open. */
export function NavLinks({ className = '' }: { className?: string }): JSX.Element {
  const t = useMessages();
  const { nav } = t.technical.shell;
  const pathname = usePathname();
  const ticker = tickerOf(pathname);
  const screen = pathname.split('/')[1];
  const links = [
    { name: t.watchlist, href: '/', current: screen === '' },
    // Without a stock in the address, /stock and /technical open the last one looked at.
    { name: nav.fundamentals, href: ticker ? stockPath(ticker) : '/stock', current: screen === 'stock' },
    { name: nav.technical, href: ticker ? technicalPath(ticker) : '/technical', current: screen === 'technical' },
    { name: nav.glossary, href: '/glossary', current: screen === 'glossary' },
  ];
  return (
    <nav aria-label={nav.label} className={className}>
      {links.map(({ name, href, current }) => (
        <Link
          key={name} href={href} aria-current={current ? 'page' : undefined}
          className={`py-1 ${current ? 'font-medium text-text' : 'text-muted hover:text-text'}`}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
