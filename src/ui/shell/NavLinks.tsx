'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { newsPath } from './paths';

/** The screens of the site, in the top bar. Each link always leads to the same place; a stock has its own buttons in StockScreens, and the glossary is in SiteFooter. */
export function NavLinks({ className = '' }: { className?: string }): JSX.Element {
  const t = useMessages();
  const { nav } = t.technical.shell;
  const screen = usePathname().split('/')[1];
  const links = [
    { name: t.home.menu, href: '/', current: screen === '' },
    { name: t.watchlist, href: '/watchlist', current: screen === 'watchlist' },
    { name: nav.fundamentals, href: '/stock', current: screen === 'stock' },
    { name: nav.technical, href: '/technical', current: screen === 'technical' },
    { name: t.news, href: newsPath(), current: screen === 'news' },
    { name: t.voices.menu, href: '/investors', current: screen === 'investors' },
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
