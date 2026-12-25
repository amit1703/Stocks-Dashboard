'use client';

import Link from 'next/link';
import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { AI_COST_PATH } from '@/src/ui/shell/paths';

/** The quiet corner under every page that leads to what the AI costs. */
export function AiCostLink(): JSX.Element {
  return (
    <footer className="mx-auto mt-6 max-w-[1296px] px-5 sm:px-8 xl:px-12">
      <Link href={AI_COST_PATH} className="inline-flex min-h-11 items-center text-[13px] text-faint hover:text-text">{useMessages().aiCost.title}</Link>
    </footer>
  );
}
