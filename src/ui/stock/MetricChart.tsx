'use client';

import type { JSX } from 'react';
import {
  Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { CARD_DEFS, METRIC_UNITS } from '@/src/contract/ids';
import type { CardData, Period } from '@/src/contract/types';
import { metricLabel } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { axisTicks, formatTick, stackScales, toChartRows } from './chartData';
import { ChartTooltip } from './ChartTooltip';
import { seriesColor } from './seriesStyle';

const TICK = { fill: 'var(--muted)', fontSize: 12 };
const MAX_LABELS = 12;
const DIGIT_WIDTH = 7.6;

export type ChartSize = 'lead' | 'standard';
const HEIGHTS: Record<ChartSize, string> = { lead: 'h-[320px] lg:h-[440px]', standard: 'h-[300px] lg:h-[360px]' };

/** Series on the right axis in CARD_DEFS measure something else, so they get their own strip under the main plot. */
export function MetricChart({ card, periods, count, currency, size = 'standard' }: {
  card: CardData; periods: Period[]; count: number; currency: string; size?: ChartSize;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const values = toChartRows(card, periods, count);
  const series = CARD_DEFS[card.id].series
    .map((s, i) => ({ ...s, color: seriesColor(i) }))
    .filter((s) => card.series.some((c) => c.metric === s.metric));
  const valuesOn = (axis: 'left' | 'right') => series
    .filter((s) => s.axis === axis)
    .flatMap((s) => values.map((row) => row[s.metric] as number | null));

  if ([...valuesOn('left'), ...valuesOn('right')].every((v) => v === null)) {
    return <div className={`flex items-center justify-center text-sm text-muted ${HEIGHTS[size]}`}>{t.noDataInRange}</div>;
  }

  const hasBars = series.some((s) => s.kind === 'bar');
  const lowerSeries = series.filter((s) => s.axis === 'right');
  const upperTicks = axisTicks(valuesOn('left'));
  const lowerTicks = lowerSeries.length > 0 ? axisTicks(valuesOn('right'), 2, 3) : [];
  const scales = lowerSeries.length > 0 ? stackScales(upperTicks, lowerTicks) : null;
  const plotted = (axis: 'left' | 'right', value: number) => (axis === 'right' && scales ? scales.toPlot(value) : value);
  const rows = scales === null ? values : values.map((row) => ({
    ...row,
    ...Object.fromEntries(lowerSeries.map(({ metric }) => {
      const value = row[metric] as number | null;
      return [metric, value === null ? null : scales.toPlot(value)];
    })),
  }));
  // A plain space would let Recharts break 'TWD 500B' into two lines.
  const tickLabel = (value: number, axis: 'left' | 'right') =>
    formatTick(value, METRIC_UNITS[series.find((s) => s.axis === axis)!.metric], currency).replace(' ', '\u00a0');
  const tickText = new Map([
    ...upperTicks.map((v) => [v, 'left', v] as const),
    ...lowerTicks.map((v) => [plotted('right', v), 'right', v] as const),
  ].map(([position, axis, v]) => [position, tickLabel(v, axis)]));
  const axisWidth = Math.ceil(Math.max(...[...tickText.values()].map((t) => t.length)) * DIGIT_WIDTH) + 16;
  const labels = new Map(rows.map((row) => [row.period, row.label]));
  // Every second label on a long range, counted from the end so the latest period keeps its label.
  const labelled = rows.map((row) => row.period)
    .filter((_, i) => rows.length <= MAX_LABELS || (rows.length - 1 - i) % 2 === 0);
  const possibleSplits = card.series.flatMap((s) => {
    const def = series.find((d) => d.metric === s.metric)!;
    return s.points
      .filter((p) => labels.has(p.period) && p.value !== null && p.flags?.includes('possibleSplit'))
      .map((p) => ({ key: `${s.metric}-${p.period}`, period: p.period, value: plotted(def.axis, p.value!) }));
  });

  return (
    <div>
      {/* Time runs from left to right in every language. */}
      <div dir="ltr" className={HEIGHTS[size]}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid vertical={false} stroke="var(--panel-border)" />
            <XAxis
              dataKey="period"
              ticks={labelled}
              tickFormatter={(key: string) => labels.get(key) ?? key}
              tick={TICK}
              tickLine={false}
              axisLine={false}
              minTickGap={6}
              padding={hasBars ? undefined : { left: 12, right: 12 }}
            />
            <YAxis
              width={axisWidth}
              domain={scales?.domain ?? [upperTicks[0], upperTicks.at(-1)!]}
              ticks={[...tickText.keys()]}
              interval={0}
              tick={TICK}
              tickFormatter={(v: number) => tickText.get(v) ?? ''}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              content={<ChartTooltip card={card} periods={periods} currency={currency} />}
              cursor={{ fill: 'var(--muted)', fillOpacity: 0.12, stroke: 'var(--muted)', strokeOpacity: 0.4 }}
              isAnimationActive={false}
              wrapperStyle={{ zIndex: 10 }}
            />
            {series.map((s) => (s.kind === 'bar' ? (
              <Bar
                key={s.metric} dataKey={s.metric} fill={s.color}
                maxBarSize={32} radius={[2, 2, 0, 0]} isAnimationActive={false}
              >
                {/* The latest period stands out from its history. */}
                {rows.map((row, i) => <Cell key={row.period} fillOpacity={i === rows.length - 1 ? 1 : 0.62} />)}
              </Bar>
            ) : (
              <Line
                key={s.metric} dataKey={s.metric} stroke={s.color} strokeWidth={2}
                dot={{ r: 3, fill: s.color, stroke: 'var(--bg)', strokeWidth: 1 }} activeDot={{ r: 5 }}
                connectNulls={false} isAnimationActive={false}
              />
            )))}
            <ReferenceLine y={0} stroke="var(--rule)" />
            {scales && <ReferenceLine y={scales.toPlot(0)} stroke="var(--rule)" />}
            {possibleSplits.map((p) => (
              <ReferenceDot
                key={p.key} x={p.period} y={p.value}
                r={5} fill="var(--warn)" stroke="var(--bg)" strokeWidth={2}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {series.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
          {series.map((s) => (
            <li key={s.metric} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={s.kind === 'bar' ? 'size-2.5 rounded-[2px]' : 'h-0.5 w-3.5'}
                style={{ background: s.color }}
              />
              {metricLabel(s.metric, lang)}
            </li>
          ))}
        </ul>
      )}
      {possibleSplits.length > 0 && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-warn">
          <span aria-hidden="true" className="size-2 rounded-full bg-warn" />
          {t.flags.possibleSplit}
        </p>
      )}
    </div>
  );
}
