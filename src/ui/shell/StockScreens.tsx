'use client';

import Link from 'next/link';
import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { stockPath, technicalPath } from './paths';

/** Beside the name of a stock: its two screens, with the open one marked. */
export function StockScreens({ ticker, current, className = '' }: {
  ticker: string; current: 'fundamentals' | 'technical'; className?: string;
}): JSX.Element {
  const { nav } = useMessages().technical.shell;
  const screens = [{ id: 'fundamentals', href: stockPath(ticker) }, { id: 'technical', href: technicalPath(ticker) }] as const;
  return (
    <nav aria-label={nav.ofStock(ticker)} className={`flex w-fit rounded-full bg-panel p-1 ${className}`}>
      {screens.map(({ id, href }) => (
        <Link
          key={id} href={href} aria-current={id === current ? 'page' : undefined}
          className={`flex min-h-9 items-center rounded-full px-4 text-sm font-medium ${id === current ? 'bg-panel-border' : 'text-muted hover:text-text'}`}
        >
          {nav[id]}
        </Link>
      ))}
    </nav>
  );
}
