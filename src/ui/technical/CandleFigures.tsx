'use client';

import type { JSX, ReactNode } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import type { Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { Messages } from '@/src/i18n/messages';
import type { Candle, LineId, TechnicalPageData } from '@/src/technical/types';
import { changeColor } from './changeColor';
import { LINE_STYLE, OVERLAY_COLORS, type OverlaySwitch } from './overlays';
import { formatAnchor, formatBarTime } from './time';

/** The place of a candle on the page. Without one, or when it is of another page, that of the last candle. */
function indexOf({ candles }: TechnicalPageData, candle: Candle | null): number {
  const found = candle ? candles.findIndex((c) => c.t === candle.t) : -1;
  return found < 0 ? candles.length - 1 : found;
}

/** The value of each line that is on, at a candle or at the last one. id: of the switch, except for the volume average and the VWAPs. */
export function lineFigures(
  page: TechnicalPageData, on: Set<OverlaySwitch>, candle: Candle | null, t: Messages['technical']['chart'], lang: Lang,
): { id: string; color: string; label: string; text: string }[] {
  const index = indexOf(page, candle);
  const price = (value: number | null) => formatValue(value, 'perShare', page.currency);
  const lines = (Object.keys(LINE_STYLE) as LineId[])
    .filter((id) => on.has(LINE_STYLE[id].overlay) && page.lines[id])
    .map((id) => {
      const value = page.lines[id]![index]?.v ?? null;
      const { overlay, color, pane } = LINE_STYLE[id];
      return {
        id, color,
        label: id === 'volumeAvg50' ? t.volumeAverage : t.overlays[overlay],
        text: pane === 'volume' ? formatValue(value, 'shares') : pane === 'cci' && value !== null ? value.toFixed(0) : price(value),
      };
    });
  const anchored = !on.has('anchoredVwap') ? [] : page.anchoredVwaps.map((anchor) => ({
    id: anchor.id, color: OVERLAY_COLORS.anchoredVwap, label: t.customAnchor(formatAnchor(anchor.anchorT, lang)),
    text: price(anchor.points.find((p) => p.t === page.candles[index].t)?.v ?? null),
  }));
  return [...lines, ...anchored];
}

/** The figures of the candle under the pointer, or of the last one, in one line; a phone breaks it in two. */
export function CandleFigures({ page, candle }: { page: TechnicalPageData; candle: Candle | null }): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const { candles, currency, timeframe } = page;
  const index = indexOf(page, candle);
  const shown = candles[index];
  const change = index > 0 ? shown.c / candles[index - 1].c - 1 : null;
  const price = (value: number) => formatValue(value, 'perShare', currency);
  const figure = (label: string, value: ReactNode, className = '') => (
    <div className="flex gap-1.5">
      <dt className="text-muted">{label}</dt>
      <dd className={className}><Ltr>{value}</Ltr></dd>
    </div>
  );
  return (
    <dl data-testid="candle-figures" className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs sm:gap-x-4 sm:text-sm">
      <div>
        <dt className="sr-only">{t.ohlc.date}</dt>
        <dd className="font-medium">{formatBarTime(shown.t, timeframe, lang)}</dd>
      </div>
      {figure(t.ohlc.close, price(shown.c))}
      {figure(t.ohlc.change, formatChange(change, 'pct'), changeColor(change))}
      {figure(t.ohlc.open, price(shown.o))}
      {figure(t.ohlc.high, price(shown.h))}
      {figure(t.ohlc.low, price(shown.l))}
      {figure(t.ohlc.volume, formatValue(shown.v, 'shares'))}
    </dl>
  );
}

/** The values of the lines at the candle under the pointer, over the top of the chart. Without a pointer the menu of layers has them. */
export function LineFigures({ page, on, candle, reported }: {
  page: TechnicalPageData; on: Set<OverlaySwitch>; candle: Candle; reported: boolean;
}): JSX.Element | null {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const figures = lineFigures(page, on, candle, t, lang);
  if (reported) figures.push({ id: 'earnings', color: OVERLAY_COLORS.earnings, label: t.reported, text: '' });
  if (figures.length === 0) return null;
  return (
    // The price scale at the right stays free, and the pointer still reaches the chart.
    <dl
      data-testid="line-figures"
      className="pointer-events-none absolute top-0 right-20 left-0 z-10 mx-auto flex w-fit flex-wrap justify-center gap-x-4 gap-y-0.5 rounded-xl bg-bg/85 px-2 py-1 text-xs sm:text-sm"
    >
      {figures.map((line) => (
        <div key={line.id} className="flex items-center gap-1.5">
          <dt className="flex items-center gap-1.5 text-muted">
            <span aria-hidden="true" className="h-0.5 w-3.5 rounded-full" style={{ background: line.color }} />
            {line.label}
          </dt>
          <dd><Ltr>{line.text}</Ltr></dd>
        </div>
      ))}
    </dl>
  );
}
