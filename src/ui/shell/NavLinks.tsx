'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import type { IconName } from './icons';
import { newsPath } from './paths';

export interface Screen { id: IconName; name: string; short: string; href: string; current: boolean; }

/** The screens of the site, in the order of the bars. Each always leads to the same place. short: the name where there is little room. */
export function useScreens(): Screen[] {
  const t = useMessages();
  const { nav } = t.technical.shell;
  const screen = usePathname().split('/')[1];
  return [
    { id: 'home', name: t.home.menu, short: t.home.menu, href: '/', current: screen === '' },
    { id: 'watchlist', name: t.watchlist, short: t.watchlistShort, href: '/watchlist', current: screen === 'watchlist' },
    { id: 'fundamentals', name: nav.fundamentals, short: nav.fundamentals, href: '/stock', current: screen === 'stock' },
    { id: 'technical', name: nav.technical, short: nav.technical, href: '/technical', current: screen === 'technical' },
    { id: 'news', name: t.news, short: t.news, href: newsPath(), current: screen === 'news' },
    { id: 'investors', name: t.voices.menu, short: t.voices.menu, href: '/investors', current: screen === 'investors' },
  ];
}

/**
 * The screens in the top bar, as words. The one that is open has a line under it. A stock has its own buttons in
 * StockScreens, and the glossary is in SiteFooter. On a phone the screens are in BottomBar instead.
 */
export function NavLinks({ className = '' }: { className?: string }): JSX.Element {
  const { nav } = useMessages().technical.shell;
  return (
    <nav aria-label={nav.label} className={className}>
      {useScreens().map(({ name, href, current }) => (
        <Link
          key={href} href={href} aria-current={current ? 'page' : undefined}
          // The line is drawn before the link, because on a touch screen the space after it widens what a finger can press.
          className={`relative py-2 before:absolute before:inset-x-0 before:bottom-0 before:h-[1.5px] before:rounded-full ${current ? 'font-semibold text-text before:bg-text' : 'text-muted hover:text-text'}`}
        >
          {name}
        </Link>
      ))}
    </nav>
  );
}
