'use client';

import { useEffect, useRef, type JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { dirOf } from '@/src/i18n/lang';
import type { Candle, Timeframe } from '@/src/technical/types';
import { formatBarTime } from './time';

export interface ClickedCandle { candle: Candle; x: number; y: number; }

/** What can be done with a clicked candle. It opens at the candle and closes on Escape or a press elsewhere. */
export function CandleMenu({ clicked: { candle, x, y }, timeframe, busy, onAnchor, onClose }: {
  clicked: ClickedCandle; timeframe: Timeframe; busy: boolean; onAnchor: () => void; onClose: () => void;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const menu = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    // The focus goes back to the chart when the menu closes, unless something else was pressed meanwhile.
    opener.current ??= document.activeElement as HTMLElement | null;
    button.current?.focus({ preventScroll: true });
    return () => { if (document.activeElement === document.body) opener.current?.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    const onPress = (event: PointerEvent) => { if (!menu.current?.contains(event.target as Node)) onClose(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPress);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPress);
    };
  }, [onClose]);
  return (
    <div
      ref={menu}
      role="dialog"
      aria-label={formatBarTime(candle.t, timeframe, lang)}
      dir={dirOf(lang)}
      className="absolute z-20 w-56 rounded-2xl border border-panel-border bg-panel p-3 text-sm shadow-xl"
      style={{ left: `clamp(0px, ${x - 112}px, calc(100% - 14rem))`, top: `clamp(0px, ${y + 14}px, calc(100% - 6rem))` }}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="px-1 text-muted">{formatBarTime(candle.t, timeframe, lang)}</p>
        <button type="button" aria-label={t.close} onClick={onClose} className="size-7 cursor-pointer rounded-full text-muted hover:bg-panel-border hover:text-text">✕</button>
      </div>
      <button
        ref={button} type="button" disabled={busy} onClick={onAnchor}
        className="mt-2 w-full cursor-pointer rounded-full bg-text px-4 py-1.5 font-medium text-bg hover:opacity-90 disabled:opacity-60"
      >
        {t.anchorHere}
      </button>
    </div>
  );
}
