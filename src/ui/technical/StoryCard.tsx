'use client';

import type { JSX, ReactNode } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';

/** What stands over the chart: its story, and whether the chart shows only that or the layers that the reader chose. */
export function StoryCard({ accent, mainLabel, isMain, onMain, hiddenWhenLow, children }: {
  accent: string; mainLabel: string; isMain: boolean; onMain: (isMain: boolean) => void;
  /** On a full screen that is small the candles need all of the height. */
  hiddenWhenLow: boolean; children: ReactNode;
}): JSX.Element {
  const t = useMessages().technical.chart;
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-2xl border-s-4 bg-panel px-4 py-3 ${accent} ${hiddenWhenLow ? 'max-md:hidden [@media(max-height:600px)]:hidden' : ''}`}>
      <div className="min-w-0 max-w-[100ch] flex-1 basis-72">{children}</div>
      <div role="group" aria-label={t.shownOnChart} className="flex rounded-full bg-bg p-1">
        {[true, false].map((main) => (
          <button
            key={String(main)} type="button" aria-pressed={isMain === main} onClick={() => onMain(main)}
            className="min-h-9 cursor-pointer rounded-full px-4 text-sm text-muted hover:text-text aria-pressed:bg-panel-border aria-pressed:text-text"
          >
            {main ? mainLabel : t.allLayers}
          </button>
        ))}
      </div>
    </div>
  );
}
