import type { JSX } from 'react';
import {
  Bar, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { CARD_DEFS, METRIC_LABELS, METRIC_UNITS } from '@/src/contract/ids';
import type { CardData, Period } from '@/src/contract/types';
import { alignedAxes, formatTick, toChartRows } from './chartData';
import { ChartTooltip, FLAG_TEXT } from './ChartTooltip';
import { seriesColor } from './seriesStyle';

const TICK = { fill: 'var(--muted)', fontSize: 11 };
const MAX_LABELS = 12;

export function MetricChart({ card, periods, count, currency }: {
  card: CardData; periods: Period[]; count: number; currency: string;
}): JSX.Element {
  const rows = toChartRows(card, periods, count);
  const series = CARD_DEFS[card.id].series
    .map((s, i) => ({ ...s, color: seriesColor(i) }))
    .filter((s) => card.series.some((c) => c.metric === s.metric));
  const valuesOn = (axis: 'left' | 'right') => series
    .filter((s) => s.axis === axis)
    .flatMap((s) => rows.map((row) => row[s.metric] as number | null));

  if ([...valuesOn('left'), ...valuesOn('right')].every((v) => v === null)) {
    return <div className="flex h-[240px] items-center justify-center text-sm text-muted">No data in this range.</div>;
  }

  const hasBars = series.some((s) => s.kind === 'bar');
  const hasRightAxis = series.some((s) => s.axis === 'right');
  const ticks = alignedAxes(valuesOn('left'), valuesOn('right'));
  const labels = new Map(rows.map((row) => [row.period, row.label]));
  // Every second label on a long range, counted from the end so the latest period keeps its label.
  const labelled = rows.map((row) => row.period)
    .filter((_, i) => rows.length <= MAX_LABELS || (rows.length - 1 - i) % 2 === 0);
  const possibleSplits = card.series.flatMap((s) => {
    const def = series.find((d) => d.metric === s.metric)!;
    return s.points
      .filter((p) => labels.has(p.period) && p.value !== null && p.flags?.includes('possibleSplit'))
      .map((p) => ({ key: `${s.metric}-${p.period}`, axis: def.axis, period: p.period, value: p.value! }));
  });

  const yAxis = (axis: 'left' | 'right') => {
    const metric = series.find((s) => s.axis === axis)?.metric;
    return metric && (
      <YAxis
        yAxisId={axis}
        orientation={axis}
        width="auto"
        domain={[ticks[axis][0], ticks[axis].at(-1)!]}
        ticks={ticks[axis]}
        interval={0}
        tick={TICK}
        tickFormatter={(v: number) => formatTick(v, METRIC_UNITS[metric], currency)}
        axisLine={false}
        tickLine={false}
      />
    );
  };

  return (
    <div>
      {series.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {series.map((s) => (
            <li key={s.metric} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={s.kind === 'bar' ? 'size-2.5 rounded-sm' : 'h-0.5 w-3.5'}
                style={{ background: s.color }}
              />
              {METRIC_LABELS[s.metric]}
            </li>
          ))}
        </ul>
      )}
      <div className="h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: hasRightAxis ? 4 : 16, bottom: 0, left: 0 }} barGap={2}>
            <CartesianGrid vertical={false} stroke="var(--panel-border)" yAxisId="left" />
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
            {yAxis('left')}
            {yAxis('right')}
            <Tooltip
              content={<ChartTooltip card={card} periods={periods} currency={currency} />}
              cursor={{ fill: 'var(--muted)', fillOpacity: 0.12, stroke: 'var(--muted)', strokeOpacity: 0.4 }}
              isAnimationActive={false}
              wrapperStyle={{ zIndex: 10 }}
            />
            {series.map((s) => (s.kind === 'bar' ? (
              <Bar
                key={s.metric} dataKey={s.metric} yAxisId={s.axis} fill={s.color}
                maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false}
              />
            ) : (
              <Line
                key={s.metric} dataKey={s.metric} yAxisId={s.axis} stroke={s.color} strokeWidth={2}
                dot={{ r: 3, fill: s.color, stroke: 'var(--panel)', strokeWidth: 1 }} activeDot={{ r: 5 }}
                connectNulls={false} isAnimationActive={false}
              />
            )))}
            <ReferenceLine y={0} yAxisId="left" stroke="var(--muted)" />
            {possibleSplits.map((p) => (
              <ReferenceDot
                key={p.key} x={p.period} y={p.value} yAxisId={p.axis}
                r={5} fill="var(--warn)" stroke="var(--panel)" strokeWidth={2}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {possibleSplits.length > 0 && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-warn">
          <span aria-hidden="true" className="size-2 rounded-full bg-warn" />
          {FLAG_TEXT.possibleSplit}
        </p>
      )}
    </div>
  );
}
