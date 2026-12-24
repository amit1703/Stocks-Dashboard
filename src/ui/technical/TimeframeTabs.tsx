'use client';

import Link from 'next/link';
import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import type { Timeframe } from '@/src/technical/types';
import { technicalPath } from '@/src/ui/shell/paths';

const TIMEFRAMES: Timeframe[] = ['1d', '4h', '1h'];

export function TimeframeTabs({ ticker, timeframe }: { ticker: string; timeframe: Timeframe }): JSX.Element {
  const t = useMessages().technical.chart;
  return (
    <nav aria-label={t.candleLength} className="inline-flex rounded-full bg-panel p-1">
      {TIMEFRAMES.map((one) => (
        <Link
          key={one}
          href={technicalPath(ticker, one)}
          scroll={false}
          aria-current={one === timeframe ? 'page' : undefined}
          className="rounded-full px-3.5 py-1 text-sm text-muted hover:text-text aria-[current=page]:bg-panel-border aria-[current=page]:text-text"
        >
          {t.timeframes[one]}
        </Link>
      ))}
    </nav>
  );
}
