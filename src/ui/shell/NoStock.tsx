'use client';

import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { SearchBox } from './SearchBox';

/** Fundamentals or Technical before any stock was opened, and with an empty watchlist. */
export function NoStock({ title }: { title: string }): JSX.Element {
  const t = useMessages();
  return (
    <main className="mx-auto max-w-[1760px] space-y-4 px-5 py-8 sm:px-8 sm:py-12 xl:px-12">
      <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">{title}</h1>
      <p className="text-lg">{t.noStock}</p>
      <div className="max-w-md"><SearchBox /></div>
    </main>
  );
}
