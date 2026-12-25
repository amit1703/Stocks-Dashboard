'use client';

import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import type { Setup } from '@/src/technical/setups';
import { SetupStory } from './SetupStory';

/** Over the chart: what was found in it and why, and whether the chart shows only that or every layer. */
export function SetupCard({ setup, complete, focused, onFocus }: {
  setup: Setup; complete: boolean; focused: boolean; onFocus?: (focused: boolean) => void;
}): JSX.Element {
  const t = useMessages().technical.chart;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 rounded-2xl border-s-4 border-setup bg-panel px-4 py-3">
      <div className="min-w-0 max-w-[100ch] flex-1 basis-72">
        <h2 className="text-lg leading-snug font-semibold text-setup">{t.setupNames[setup.group]}</h2>
        <p className="mt-0.5 text-sm"><SetupStory events={setup.events} complete={complete} inline /></p>
      </div>
      {onFocus && (
        <div role="group" aria-label={t.shownOnChart} className="flex rounded-full bg-bg p-1">
          {[true, false].map((only) => (
            <button
              key={String(only)} type="button" aria-pressed={focused === only} onClick={() => onFocus(only)}
              className="min-h-9 cursor-pointer rounded-full px-4 text-sm text-muted hover:text-text aria-pressed:bg-panel-border aria-pressed:text-text"
            >
              {only ? t.onlySetup : t.allLayers}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
