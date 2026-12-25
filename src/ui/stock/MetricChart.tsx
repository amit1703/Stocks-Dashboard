'use client';

import { useId, type JSX } from 'react';
import {
  Area, Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { formatValue } from '@/src/contract/format';
import { CARD_DEFS, METRIC_UNITS, type MetricId } from '@/src/contract/ids';
import type { CardData, Period } from '@/src/contract/types';
import { metricLabel, periodLabel } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { axisTicks, formatTick, stackScales, toChartRows } from './chartData';
import { ChartTooltip } from './ChartTooltip';
import { seriesColor } from './seriesStyle';

const TICK = { fill: 'var(--muted)', fontSize: 12 };
const MAX_LABELS = 12;
const DIGIT_WIDTH = 7.6;

export type ChartSize = 'page' | 'standard' | 'small';
const HEIGHTS: Record<ChartSize, string> = {
  page: 'h-[340px] lg:h-[500px]', standard: 'h-[240px] lg:h-[340px]', small: 'h-[200px] lg:h-[240px]',
};

/** A period under the axis. In Hebrew a quarter takes two lines, "רבעון 3" over "2027": in one line only a few would fit. */
function PeriodTick({ x, y, payload, text }: { x?: number | string; y?: number | string; payload?: { value: string }; text: (key: string) => string }): JSX.Element {
  const lines = text(payload!.value).split(', ');
  return (
    <text x={x} y={y} textAnchor="middle" {...TICK}>
      {lines.map((line, i) => <tspan key={line} x={x} dy={i === 0 ? '0.71em' : '1.25em'}>{line}</tspan>)}
    </text>
  );
}

const FEW = 12;

/**
 * Where a line needs a dot: its last point, and any point with no neighbour to draw a line to.
 * A line with a gap in it, or with few points, gets a dot on every figure, so that it is clear which were reported.
 */
function dotted(values: (number | null)[]): Set<number> {
  const known = (i: number) => values[i] !== null && values[i] !== undefined;
  const last = values.findLastIndex((v) => v !== null);
  const first = values.findIndex((v) => v !== null);
  const hasGap = values.some((_, i) => i > first && i < last && !known(i));
  if (hasGap || values.length <= FEW) return new Set(values.flatMap((_, i) => (known(i) ? [i] : [])));
  return new Set(values.flatMap((_, i) => (known(i) && (i === last || (!known(i - 1) && !known(i + 1))) ? [i] : [])));
}

/** Series on the right axis in CARD_DEFS measure something else, so they get their own strip under the main plot. */
export function MetricChart({ card, periods, count, currency, size = 'standard', legendValue = () => false }: {
  card: CardData; periods: Period[]; count: number; currency: string; size?: ChartSize;
  /** Which measures show their latest figure in the legend: those that stand nowhere else on the page. */
  legendValue?: (metric: MetricId) => boolean;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const gradient = useId();
  const values = toChartRows(card, periods, count);
  const shown = CARD_DEFS[card.id].series
    .map((s, i) => ({ ...s, color: seriesColor(i) }))
    .filter((s) => card.series.some((c) => c.metric === s.metric));
  // A series of the lower strip that is shown alone takes the whole plot.
  const alone = shown.every((s) => s.axis === 'right');
  const series = alone ? shown.map((s) => ({ ...s, axis: 'left' as const })) : shown;
  const valuesOn = (axis: 'left' | 'right') => series
    .filter((s) => s.axis === axis)
    .flatMap((s) => values.map((row) => row[s.metric] as number | null));

  if ([...valuesOn('left'), ...valuesOn('right')].every((v) => v === null)) {
    return <div className={`flex items-center justify-center text-sm text-muted ${HEIGHTS[size]}`}>{t.noDataInRange}</div>;
  }

  const hasBars = series.some((s) => s.kind === 'bar');
  // One line alone gets a soft fill under it. More lines would cover each other.
  const filled = !hasBars && series.length === 1;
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
  const labels = new Map(rows.map((row) => [row.period, periodLabel(row.label, lang)]));
  const tickOf = (key: string) => labels.get(key) ?? key;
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
          <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barGap={3} barCategoryGap="26%">
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={series[0].color} stopOpacity={0.28} />
                <stop offset="1" stopColor={series[0].color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis
              dataKey="period"
              ticks={labelled}
              // Recharts measures this text to decide which labels fit.
              tickFormatter={(key: string) => tickOf(key).split(', ')[0]}
              tick={<PeriodTick text={tickOf} />}
              height={[...labels.values()].some((label) => label.includes(', ')) ? 40 : 30}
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
              cursor={{ fill: 'var(--muted)', fillOpacity: 0.08, stroke: 'var(--muted)', strokeOpacity: 0.3 }}
              isAnimationActive={false}
              wrapperStyle={{ zIndex: 10 }}
            />
            {filled && (
              <Area
                dataKey={series[0].metric} type="monotone" stroke="none" fill={`url(#${gradient})`}
                connectNulls={false} isAnimationActive={false} activeDot={false} tooltipType="none"
              />
            )}
            {series.map((s) => {
              if (s.kind === 'bar') {
                return (
                  <Bar
                    key={s.metric} dataKey={s.metric} fill={s.color}
                    maxBarSize={30} radius={[8, 8, 0, 0]} isAnimationActive={false}
                  >
                    {/* The latest period stands out from its history. */}
                    {rows.map((row, i) => <Cell key={row.period} fillOpacity={i === rows.length - 1 ? 1 : 0.5} />)}
                  </Bar>
                );
              }
              const dots = dotted(rows.map((row) => row[s.metric] as number | null));
              return (
                <Line
                  key={s.metric} dataKey={s.metric} type="monotone" stroke={s.color} strokeWidth={2.5} strokeLinecap="round"
                  dot={({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) => (dots.has(index!)
                    ? <circle key={index} cx={cx} cy={cy} r={index === Math.max(...dots) ? 4.5 : 3.5} fill={s.color} stroke="var(--bg)" strokeWidth={2} />
                    : <g key={index} />)}
                  activeDot={{ r: 5, stroke: 'var(--bg)', strokeWidth: 2 }}
                  connectNulls={false} isAnimationActive={false}
                />
              );
            })}
            <ReferenceLine y={0} stroke="var(--panel-border)" />
            {scales && <ReferenceLine y={scales.toPlot(0)} stroke="var(--panel-border)" />}
            {possibleSplits.map((p) => (
              <ReferenceDot
                key={p.key} x={p.period} y={p.value}
                r={5} fill="var(--warn)" stroke="var(--bg)" strokeWidth={2}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {(series.length > 1 || legendValue(series[0].metric)) && (
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-muted">
          {series.map((s) => {
            const latest = card.series.find((c) => c.metric === s.metric)!.points.findLast((p) => p.value !== null);
            return (
              <li key={s.metric} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={s.kind === 'bar' ? 'size-2.5 rounded-full' : 'h-[3px] w-4 rounded-full'}
                  style={{ background: s.color }}
                />
                <span>{metricLabel(s.metric, lang)}</span>
                {latest && legendValue(s.metric) && <Ltr className="font-medium text-text">{formatValue(latest.value, METRIC_UNITS[s.metric], currency)}</Ltr>}
              </li>
            );
          })}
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
