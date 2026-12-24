import type { AnchoredVwap, Candle, LineId, LinePoint, TechnicalPageData } from '@/src/technical/types';
import { LEVEL_COLORS, levelNames } from './levelNames';
import { LINE_STYLE, OVERLAY_COLORS, type OverlaySwitch } from './overlays';

export type Pane = 'price' | 'volume' | 'cci';
/** last: the line stops here, and the next point starts it anew. */
export interface ModelPoint { time: number; value: number; last?: true; }

/**
 * What the chart draws. Colours may be design tokens, such as var(--pos), with two hex digits of opacity after them;
 * a canvas cannot read those, so TechnicalChart replaces them by their values.
 */
export interface ChartModel {
  candles: { time: number; open: number; high: number; low: number; close: number }[];
  /** anchor: set on an anchored VWAP, which is labelled where it starts. */
  lines: { id: string; color: string; pane: Pane; data: ModelPoint[]; anchor?: AnchoredVwap }[];
  volume: (ModelPoint & { color: string })[];
  priceLines: { price: number; color: string; title: string; dashed: boolean }[];
  zones: { low: number; high: number; color: string }[];
  segments: { id: string; color: string; dashed: boolean; data: ModelPoint[] }[];
  markers: { time: number; side: 'high' | 'low' }[];
}

interface Range { min: number; max: number; }

/**
 * How much of a line the price scale makes room for. The candles keep at least half of the height: a 200-week average
 * far under the price would otherwise press them flat. null when the line is out of sight.
 */
export function roomForLine(line: Range, candles: Range): Range | null {
  const spare = (candles.max - candles.min) / 2;
  const [min, max] = [Math.max(line.min, candles.min - spare), Math.min(line.max, candles.max + spare)];
  return min <= max ? { min, max } : null;
}

const dayOf = (t: number) => Math.floor(t / 86_400);   // A New York session lies within one UTC day.

/** The points that have a value. The line stops before a gap, and with `bySession` also at the end of each session. */
function withoutGaps(points: LinePoint[], bySession = false): ModelPoint[] {
  return points.flatMap(({ t, v }, i): ModelPoint[] => {
    if (v === null) return [];
    const next = points[i + 1];
    const stops = next !== undefined && (next.v === null || (bySession && dayOf(next.t) !== dayOf(t)));
    return [{ time: t, value: v, ...(stops && { last: true as const }) }];
  });
}

export const candleColor = ({ o, c }: Candle): string => (c >= o ? 'var(--pos)' : 'var(--neg)');

export function buildChartModel(page: TechnicalPageData, on: Set<OverlaySwitch>): ChartModel {
  const { candles, channel } = page;
  const times = new Set(candles.map((c) => c.t));
  const names = levelNames(page.levels);
  const levels = on.has('levels') ? page.levels : [];

  const lines: ChartModel['lines'] = (Object.keys(LINE_STYLE) as LineId[])
    .filter((id) => on.has(LINE_STYLE[id].overlay))
    .map((id) => ({ id, color: LINE_STYLE[id].color, pane: LINE_STYLE[id].pane, data: withoutGaps(page.lines[id] ?? [], id === 'vwapSession') }));
  if (on.has('anchoredVwap')) {
    lines.push(...page.anchoredVwaps.map((anchor) => ({
      id: anchor.id, color: OVERLAY_COLORS.anchoredVwap, pane: 'price' as const, data: withoutGaps(anchor.points), anchor,
    })));
  }

  const segments: ChartModel['segments'] = !on.has('trendLines') ? [] : page.trendLines.map(({ kind, from, to }) => ({
    id: `trend-${kind}`, color: OVERLAY_COLORS.trendLines, dashed: false,
    data: [{ time: from.t, value: from.price }, { time: to.t, value: to.price }],
  }));
  if (on.has('channel') && channel) {
    const line = (id: string, offset: number) => ({
      id, color: OVERLAY_COLORS.channel, dashed: offset !== 0,
      data: [{ time: channel.from.t, value: channel.from.mid + offset }, { time: channel.to.t, value: channel.to.mid + offset }],
    });
    segments.push(line('channel-mid', 0), line('channel-upper', channel.halfWidth), line('channel-lower', -channel.halfWidth));
  }

  return {
    candles: candles.map(({ t, o, h, l, c }) => ({ time: t, open: o, high: h, low: l, close: c })),
    lines: lines.filter((line) => line.data.length > 0),
    volume: on.has('volume') ? candles.map((c) => ({ time: c.t, value: c.v, color: `${candleColor(c)}80` })) : [],
    priceLines: levels.map((l) => ({
      price: l.price, color: LEVEL_COLORS[l.kind], title: names.get(l.id)!, dashed: l.origin === 'auto',
    })),
    zones: levels.map((l) => ({ low: l.low, high: l.high, color: `${LEVEL_COLORS[l.kind]}1f` })),
    segments,
    markers: on.has('pivots') ? page.pivots.filter((p) => times.has(p.t)).map((p) => ({ time: p.t, side: p.side })) : [],
  };
}
