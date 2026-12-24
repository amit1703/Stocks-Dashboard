'use client';

import type { JSX, ReactNode } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { Candle, LineId, TechnicalPageData } from '@/src/technical/types';
import { changeColor } from './changeColor';
import { LINE_STYLE, OVERLAY_COLORS, type OverlaySwitch } from './overlays';
import { formatAnchor, formatBarTime } from './time';

/** The figures of the candle under the pointer, or of the last one. */
export function HoverLegend({ page, on, candle }: {
  page: TechnicalPageData; on: Set<OverlaySwitch>; candle: Candle | null;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const { candles, currency, timeframe } = page;
  const found = candle ? candles.findIndex((c) => c.t === candle.t) : -1;
  const index = found < 0 ? candles.length - 1 : found;
  const shown = candles[index];
  const change = index > 0 ? shown.c / candles[index - 1].c - 1 : null;
  const price = (value: number | null) => formatValue(value, 'perShare', currency);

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
    id: anchor.id, color: OVERLAY_COLORS.anchoredVwap, label: anchor.kind === 'custom' ? t.customAnchor(formatAnchor(anchor.anchorT, lang)) : t.anchors[anchor.kind],
    text: price(anchor.points.find((p) => p.t === shown.t)?.v ?? null),
  }));

  const figure = (label: string, value: ReactNode, className = '') => (
    <div className="flex gap-1.5">
      <dt className="text-muted">{label}</dt>
      <dd className={className}><Ltr>{value}</Ltr></dd>
    </div>
  );
  return (
    <div data-testid="hover-legend" className="space-y-2 text-sm">
      <dl className="flex flex-wrap gap-x-5 gap-y-1">
        <div className="w-full font-medium sm:w-auto">{formatBarTime(shown.t, timeframe, lang)}</div>
        {figure(t.ohlc.open, price(shown.o))}
        {figure(t.ohlc.high, price(shown.h))}
        {figure(t.ohlc.low, price(shown.l))}
        {figure(t.ohlc.close, price(shown.c))}
        {figure(t.ohlc.change, formatChange(change, 'pct'), changeColor(change))}
        {figure(t.ohlc.volume, formatValue(shown.v, 'shares'))}
      </dl>
      {/* One row that scrolls sideways on a phone, so that the chart stays close to its figures. */}
      <dl className="-mx-5 flex gap-x-5 gap-y-1 overflow-x-auto px-5 whitespace-nowrap sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {[...lines, ...anchored].map((line) => (
          <div key={line.id} className="flex shrink-0 items-center gap-1.5">
            <span aria-hidden="true" className="h-0.5 w-3.5 rounded-full" style={{ background: line.color }} />
            <dt className="text-muted">{line.label}</dt>
            <dd><Ltr>{line.text}</Ltr></dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
