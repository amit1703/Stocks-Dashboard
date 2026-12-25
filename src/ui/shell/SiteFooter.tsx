'use client';

import Link from 'next/link';
import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';

/** At the foot of every page: what is needed now and then, and has no place in the top bar. On a phone it ends above the bar of the screens. */
export function SiteFooter(): JSX.Element {
  const t = useMessages();
  return (
    <footer className="mx-auto max-w-[1296px] px-5 pb-8 text-sm max-md:pb-28 sm:px-8 xl:px-12">
      <Link href="/glossary" className="inline-block py-3 text-muted underline hover:text-text">{t.glossary}</Link>
    </footer>
  );
}
