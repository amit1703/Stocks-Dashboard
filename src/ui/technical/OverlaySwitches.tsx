'use client';

import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import type { Timeframe } from '@/src/technical/types';
import { OverlayHelp } from './help/OverlayHelp';
import { DEFAULT_ON, OVERLAY_COLORS, OVERLAY_IDS, overlaysFor, type OverlaySwitch } from './overlays';
import { useStored } from './useStored';

const parse = (stored: unknown): OverlaySwitch[] =>
  (Array.isArray(stored) ? OVERLAY_IDS.filter((id) => stored.includes(id)) : DEFAULT_ON);

/** What is drawn, over all timeframes. The 2 stands for the second set of defaults, which replaced choices made with the first. A switch that a timeframe lacks keeps its state for the others. */
export const useOverlays = () => useStored('tech.overlays.2', parse);

export function OverlaySwitches({ timeframe, hasAnchors, on, onChange }: {
  timeframe: Timeframe; hasAnchors: boolean; on: OverlaySwitch[]; onChange: (on: OverlaySwitch[]) => void;
}): JSX.Element {
  const t = useMessages().technical.chart;
  const toggle = (id: OverlaySwitch) => onChange(on.includes(id) ? on.filter((one) => one !== id) : [...on, id]);
  return (
    // One row that scrolls sideways on a phone, up to the edges of the screen.
    <div role="group" aria-label={t.shownOnChart} className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
      {overlaysFor(timeframe, hasAnchors).map((id) => {
        const isOn = on.includes(id);
        return (
          <div key={id} className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-pressed={isOn}
              onClick={() => toggle(id)}
              className="flex cursor-pointer items-center gap-2 rounded-full bg-panel px-3.5 py-1.5 text-sm whitespace-nowrap text-muted hover:text-text aria-pressed:text-text"
            >
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-full ${isOn ? '' : 'opacity-25'}`}
                style={{ background: OVERLAY_COLORS[id] }}
              />
              {t.overlays[id]}
            </button>
            {id !== 'pivots' && <OverlayHelp id={id} />}
          </div>
        );
      })}
    </div>
  );
}
