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

/** Every computed figure that the AI opinion is based on. */
export function ReadoutTable({ readout, currency }: { readout: Readout; currency: string }): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const none = (text: string) => <span className="font-normal text-muted">{text}</span>;
  const missing = none(t.notEnoughHistory);
  const distance = (value: number | null) => (value === null ? missing : <Ltr className={changeColor(value)}>{percent(value)}</Ltr>);
  const trend = (state: TrendState | null) => (state ? <span className={TREND_COLORS[state]}>{t.trendStates[state]}</span> : missing);
  const place = (at: { price: number; pctAway: number } | null) => (at === null ? none(t.noLevel) : (
    <><Ltr>{formatValue(at.price, 'perShare', currency)}</Ltr>{' '}<span className="font-normal text-muted"><Ltr>{percent(at.pctAway)}</Ltr></span></>
  ));
  const { trend: trends, pctFrom, emaCross, cci, relVolume, channelPosition } = readout;

  const groups: { title: string; rows: [label: string, value: ReactNode][] }[] = [
    { title: t.groups.trend, rows: [
      [t.trends.short, trend(trends.short)],
      [t.trends.medium, trend(trends.medium)],
      [t.trends.long, trend(trends.long)],
      [t.channelPosition, channelPosition === null ? none(t.noChannel) : <Ltr key="c">{`${Math.round(channelPosition * 100)}%`}</Ltr>],
    ] },
    { title: t.groups.averages, rows: [
      [t.overlays.ema9, distance(pctFrom.ema9)],
      [t.overlays.ema21, distance(pctFrom.ema21)],
      [t.overlays.sma200d, distance(pctFrom.sma200d)],
      [t.overlays.sma200w, distance(pctFrom.sma200w)],
      [t.slope, distance(readout.sma200dSlopePctPerMonth)],
      [t.emaCross, emaCross ? `${t.emaStates[emaCross.state]}, ${t.forDays(emaCross.barsSince)}` : missing],
    ] },
    { title: t.groups.momentum, rows: [
      [t.overlays.cci20, cci ? <><Ltr>{cci.value.toFixed(0)}</Ltr>{' '}{none(t.cciZones[cci.zone])}</> : missing],
      [t.relVolume, relVolume === null ? missing : <Ltr key="v">{`${relVolume.toFixed(2)}x`}</Ltr>],
      [t.high52w, place(readout.high52w)],
      [t.low52w, place(readout.low52w)],
    ] },
    { title: t.groups.levels, rows: [
      [t.nearestResistance, place(readout.nearestResistance)],
      [t.nearestSupport, place(readout.nearestSupport)],
      ...readout.avwaps.map(({ kind, anchorT, pctAway }): [string, ReactNode] => [
        kind === 'custom' ? t.customAnchor(formatAnchor(anchorT, lang)) : t.anchors[kind], distance(pctAway),
      ]),
    ] },
  ];

  return (
    <div className="grid gap-x-16 gap-y-10 md:grid-cols-2 2xl:grid-cols-4">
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
