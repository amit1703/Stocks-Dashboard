'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, type JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import type { IconName } from './icons';
import { newsPath } from './paths';
import { useCurrentPlace } from './useCurrentPlace';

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
    { id: 'buyers', name: t.buyers.menu, short: t.buyers.short, href: '/buyers', current: screen === 'buyers' },
  ];
}

/** A mark that travels between the links of a bar. Under it, a link that is open marks itself until the place is known. */
const TRAVEL = 'pointer-events-none absolute top-0 left-0 motion-reduce:transition-none';

/**
 * The screens in the top bar, as words. The one that is open has a line under it, and the line travels to another
 * screen when it opens. A stock has its own buttons in StockScreens, and the glossary is beside the language in TopBar. On a phone
 * the screens are in BottomBar instead.
 */
export function NavLinks({ className = '' }: { className?: string }): JSX.Element {
  const { nav } = useMessages().technical.shell;
  const screens = useScreens();
  const bar = useRef<HTMLElement>(null);
  const { style, moving } = useCurrentPlace(bar, screens.map(({ name, current }) => `${name}${current}`).join());
  return (
    <nav ref={bar} aria-label={nav.label} className={`relative ${className}`}>
      {screens.map(({ name, href, current }) => (
        <Link
          key={href} href={href} aria-current={current ? 'page' : undefined}
          // The line is drawn before the link, because on a touch screen the space after it widens what a finger can press.
          className={`relative py-2 before:absolute before:inset-x-0 before:bottom-0 before:h-[1.5px] before:rounded-full ${current ? `font-semibold text-text ${style ? '' : 'before:bg-text'}` : 'text-muted hover:text-text'}`}
        >
          {name}
        </Link>
      ))}
      {style && (
        <span aria-hidden="true" style={style} className={`${TRAVEL} flex items-end ${moving ? 'transition-[transform,width] duration-300 ease-out' : ''}`}>
          <span className="h-[1.5px] w-full rounded-full bg-text" />
        </span>
      )}
    </nav>
  );
}
