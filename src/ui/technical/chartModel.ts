import type { AnchoredVwap, Candle, Level, LineId, LinePoint, TechnicalPageData } from '@/src/technical/types';
import { LEVEL_COLORS, levelNames } from './levelNames';
import type { LevelLine } from './LevelsPrimitive';
import { LINE_STYLE, OVERLAY_COLORS, type OverlaySwitch } from './overlays';

export type Pane = 'price' | 'volume' | 'cci';
/** last: the line stops here, and the next point starts it anew. */
export interface ModelPoint { time: number; value: number; last?: true; }

/**
 * What the chart draws. Colours may be design tokens, such as var(--candle-up), with two hex digits of opacity after them;
 * a canvas cannot read those, so TechnicalChart replaces them by their values.
 */
export interface ChartModel {
  candles: { time: number; open: number; high: number; low: number; close: number }[];
  /** anchor: set on an anchored VWAP, which is labelled where it starts. */
  lines: { id: string; color: string; pane: Pane; width: 1 | 2; dashed?: true; data: ModelPoint[]; anchor?: AnchoredVwap }[];
  volume: (ModelPoint & { color: string })[];
  levels: LevelLine[];
  /** The candles to count volume by price from; empty when it is off. */
  profile: Candle[];
  segments: { id: string; overlay: OverlaySwitch; color: string; dashed: boolean; data: ModelPoint[] }[];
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

const LEVELS_PER_SIDE = 2;

const STRONG_SCORE = 3;   // such as three touches of this week, or more that are older

/**
 * The levels that matter now: the nearest ones on each side, and every one that the owner added. The list has them all.
 * A hidden one keeps its turn, so that hiding a level does not bring another onto the chart.
 */
function nearestLevels(levels: Level[], hidden: Level[], close: number): Level[] {
  const near = (kind: Level['kind']) => [...levels, ...hidden].filter((level) => level.kind === kind && level.origin === 'auto')
    .sort((a, b) => Math.abs(a.price - close) - Math.abs(b.price - close)).slice(0, LEVELS_PER_SIDE);
  const chosen = new Set([...near('support'), ...near('resistance')]);
  return levels.filter((level) => level.origin === 'manual' || level.kind === 'atPrice' || chosen.has(level));
}

/** The points that have a value. The line stops before a gap. */
function withoutGaps(points: LinePoint[]): ModelPoint[] {
  return points.flatMap(({ t, v }, i): ModelPoint[] => {
    if (v === null) return [];
    const stops = points[i + 1]?.v === null;
    return [{ time: t, value: v, ...(stops && { last: true as const }) }];
  });
}

export const candleColor = ({ o, c }: Candle): string => (c >= o ? 'var(--candle-up)' : 'var(--candle-down)');

export function buildChartModel(page: TechnicalPageData, on: Set<OverlaySwitch>): ChartModel {
  const { candles, channel } = page;
  const times = new Set(candles.map((c) => c.t));
  const names = levelNames(page.levels);
  const levels = on.has('levels') ? nearestLevels(page.levels, page.hiddenLevels, page.readout.close) : [];

  const lines: ChartModel['lines'] = (Object.keys(LINE_STYLE) as LineId[])
    .filter((id) => on.has(LINE_STYLE[id].overlay))
    .map((id) => {
      const { color, pane, width, dashed } = LINE_STYLE[id];
      return { id, color, pane, width, dashed, data: withoutGaps(page.lines[id] ?? []) };
    });
  if (on.has('anchoredVwap')) {
    lines.push(...page.anchoredVwaps.map((anchor) => ({
      id: anchor.id, color: OVERLAY_COLORS.anchoredVwap, pane: 'price' as const, width: 1 as const, data: withoutGaps(anchor.points), anchor,
    })));
  }

  const segments: ChartModel['segments'] = !on.has('trendLines') ? [] : page.trendLines.map(({ kind, from, to }) => ({
    id: `trend-${kind}`, overlay: 'trendLines', color: OVERLAY_COLORS.trendLines, dashed: false,
    data: [{ time: from.t, value: from.price }, { time: to.t, value: to.price }],
  }));
  if (on.has('channel') && channel) {
    const line = (id: string, offset: number) => ({
      id, overlay: 'channel' as const, color: OVERLAY_COLORS.channel, dashed: offset !== 0,
      data: [{ time: channel.from.t, value: channel.from.mid + offset }, { time: channel.to.t, value: channel.to.mid + offset }],
    });
    segments.push(line('channel-mid', 0), line('channel-upper', channel.halfWidth), line('channel-lower', -channel.halfWidth));
  }

  return {
    candles: candles.map(({ t, o, h, l, c }) => ({ time: t, open: o, high: h, low: l, close: c })),
    lines: lines.filter((line) => line.data.length > 0),
    volume: on.has('volume') ? candles.map((c) => ({ time: c.t, value: c.v, color: `${candleColor(c)}b3` })) : [],
    levels: levels.map((l) => ({
      id: l.id, name: names.get(l.id)!, price: l.price, color: LEVEL_COLORS[l.kind],
      strong: l.score >= STRONG_SCORE, dashed: l.origin === 'manual',
    })),
    segments,
    profile: on.has('volumeProfile') ? candles : [],
    markers: on.has('pivots') ? page.pivots.filter((p) => times.has(p.t)).map((p) => ({ time: p.t, side: p.side })) : [],
  };
}
