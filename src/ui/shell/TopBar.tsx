'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type JSX } from 'react';
import { LanguageButton } from '@/src/i18n/LanguageButton';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { BottomBar } from './BottomBar';
import { Icon, Mark } from './icons';
import { NavLinks } from './NavLinks';
import { SearchBox } from './SearchBox';

/**
 * The bars of every page. On a wide screen one quiet row: the mark, the screens, the search box, the glossary and the language.
 * Where the row is too narrow for the search box, a button opens it under the row. On a phone the screens leave
 * the row too, for a bar at the foot of the page.
 */
export function TopBar(): JSX.Element {
  const t = useMessages();
  const pathname = usePathname();
  const [searching, setSearching] = useState(false);   // on a narrow screen only: whether the search box is open
  const search = useRef<HTMLElement>(null);

  useEffect(() => { if (searching) search.current?.querySelector('input')?.focus(); }, [searching]);
  // A result that was chosen leads to another page, where the box is folded again.
  useEffect(() => setSearching(false), [pathname]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur">
        {/* As high as --bar in globals.css says, less the line under it. */}
        <div className="mx-auto flex min-h-14 max-w-[1296px] flex-wrap items-center gap-x-2 px-5 py-1.5 sm:px-8 md:min-h-17 md:gap-x-4 md:gap-y-2 md:py-3 lg:gap-x-8 xl:gap-x-10 xl:px-12">
          <Link href="/" aria-label={t.appName} className="flex min-h-11 items-center hover:text-soft"><Mark /></Link>
          <NavLinks className="flex flex-wrap gap-x-3.5 text-[15px] max-md:hidden lg:gap-x-6 xl:gap-x-7" />
          <search ref={search} className={`min-w-0 max-xl:order-last max-xl:basis-full max-md:pb-2 xl:ms-auto xl:w-72 ${searching ? '' : 'max-xl:hidden'}`}>
            <SearchBox />
          </search>
          <button
            type="button" aria-label={t.searchOpen} aria-expanded={searching} onClick={() => setSearching(!searching)}
            className="ms-auto flex size-11 cursor-pointer items-center justify-center text-soft hover:text-text xl:hidden"
          >
            <Icon name="search" />
          </button>
          <div className="flex shrink-0 items-center gap-x-2">
            <Link
              href="/glossary" aria-current={pathname === '/glossary' ? 'page' : undefined}
              className="flex shrink-0 items-center px-1.5 py-2 text-[13px] font-semibold text-muted hover:text-text aria-[current=page]:text-text max-md:min-h-11"
            >
              {t.glossaryShort}
            </Link>
            <LanguageButton className="shrink-0 cursor-pointer px-1.5 py-2 text-[13px] font-semibold tracking-[0.04em] text-muted hover:text-text max-md:min-h-11" />
          </div>
        </div>
      </header>
      <BottomBar className="md:hidden" />
    </>
  );
}
