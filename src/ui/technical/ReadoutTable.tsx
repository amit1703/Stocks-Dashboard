'use client';

import type { JSX, ReactNode } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { Readout, TrendState } from '@/src/technical/types';
import { changeColor } from './changeColor';
import { formatAnchor } from './time';

const TREND_COLORS: Record<TrendState, string> = { up: 'text-pos', down: 'text-neg', sideways: 'text-muted' };

const percent = (value: number) => formatChange(value / 100, 'pct');

/** The figures behind the picture over the chart. The levels are not here, because they have their own table. */
export function ReadoutTable({ readout, currency }: { readout: Readout; currency: string }): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const none = (text: string) => <span className="font-normal text-muted">{text}</span>;
  const missing = none(t.notEnoughHistory);
  // In words, and always from the price: a sign alone does not say which of the two is higher.
  const fromLine = (value: number | null) => (value === null ? missing : <span className={changeColor(value)}>{t.fromAverage(value)}</span>);
  const trend = (state: TrendState | null) => (state ? <span className={TREND_COLORS[state]}>{t.trendStates[state]}</span> : missing);
  const extreme = (price: number, away: (pct: number) => string) => (
    <><Ltr>{formatValue(price, 'perShare', currency)}</Ltr>{' '}{none(away((readout.close / price - 1) * 100))}</>
  );
  const { trend: trends, pctFrom, emaCross, cci, relVolume, channelPosition, sma200dSlopePctPerMonth: slope } = readout;

  const groups: { title: string; rows: [label: string, value: ReactNode][] }[] = [
    { title: t.groups.trend, rows: [
      [t.trends.short, trend(trends.short)],
      [t.trends.medium, trend(trends.medium)],
      [t.trends.long, trend(trends.long)],
      [t.channelPosition, channelPosition === null ? none(t.noChannel) : <Ltr key="c">{`${Math.round(channelPosition * 100)}%`}</Ltr>],
    ] },
    { title: t.groups.averages, rows: [
      [t.overlays.ema9, fromLine(pctFrom.ema9)],
      [t.overlays.ema21, fromLine(pctFrom.ema21)],
      [t.overlays.sma200d, fromLine(pctFrom.sma200d)],
      [t.overlays.sma200w, fromLine(pctFrom.sma200w)],
      [t.slope, slope === null ? missing : <Ltr key="s" className={changeColor(slope)}>{percent(slope)}</Ltr>],
      [t.emaCross, emaCross ? `${t.emaStates[emaCross.state]}, ${t.forDays(emaCross.barsSince)}` : missing],
      ...readout.avwaps.map(({ anchorT, pctAway }): [string, ReactNode] => [t.customAnchor(formatAnchor(anchorT, lang)), fromLine(pctAway)]),
    ] },
    { title: t.groups.momentum, rows: [
      [t.overlays.cci20, cci ? <><Ltr>{cci.value.toFixed(0)}</Ltr>{' '}{none(t.cciZones[cci.zone])}</> : missing],
      [t.relVolume, relVolume === null ? missing : <Ltr key="v">{`${relVolume.toFixed(2)}x`}</Ltr>],
      [t.high52w, extreme(readout.high52w.price, t.fromHigh)],
      [t.low52w, extreme(readout.low52w.price, t.fromLow)],
    ] },
  ];

  return (
    <div className="grid gap-x-16 gap-y-10 md:grid-cols-2 xl:grid-cols-3">
      {groups.map(({ title, rows }) => (
        <div key={title}>
          <h3 className="mb-2 text-lg font-medium">{title}</h3>
          <dl className="divide-y divide-panel-border text-sm">
            {rows.map(([label, value], i) => (
              <div key={`${label}-${i}`} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-muted">{label}</dt>
                <dd className="shrink-0 font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
