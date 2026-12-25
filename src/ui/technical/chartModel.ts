import { earningsCandles } from '@/src/technical/earnings';
import { clearShapeOf } from '@/src/technical/outlook';
import type { KeyLine, SetupEvent } from '@/src/technical/setups';
import type { AnchoredVwap, Candle, Level, LineId, LinePoint, TechnicalPageData } from '@/src/technical/types';
import type { EarningsMark } from './EarningsPrimitive';
import { LEVEL_COLORS, levelNames } from './levelNames';
import type { LevelLine } from './LevelsPrimitive';
import { LINE_STYLE, OVERLAY_COLORS, type OverlaySwitch } from './overlays';

export type Pane = 'price' | 'volume' | 'cci';
/** last: the line stops here, and the next point starts it anew. */
export interface ModelPoint { time: number; value: number; last?: true; }

/** What a key line is to the price. */
export type KeyLineRole = 'brokenResistance' | 'resistance' | 'support' | 'brokenSupport';

/** A mark at a candle. The chart puts the event into a few words. */
export interface EventMark { time: number; price: number; side: 'above' | 'below'; event: SetupEvent; }
export interface SetupModel {
  lines: (Omit<LevelLine, 'name'> & { role: KeyLineRole })[];
  zones: { from: number; top: number; bottom: number }[];
  touches: { time: number; price: number; side: 'above' | 'below' }[];
  marks: EventMark[];
  path: { from: { time: number; price: number }; to: { time: number; price: number } } | null;
  /** The first candle that has to be seen, by its place among the candles. */
  since: number;
}

/**
 * What the chart draws. Colours may be design tokens, such as var(--candle-up), with two hex digits of opacity after them;
 * a canvas cannot read those, so TechnicalChart replaces them by their values.
 */
export interface ChartModel {
  candles: { time: number; open: number; high: number; low: number; close: number }[];
  /** anchor: set on an anchored VWAP, which is labelled where it starts. */
  lines: { id: string; color: string; pane: Pane; width: 1 | 2; dashed?: true; data: ModelPoint[]; anchor?: AnchoredVwap }[];
  volume: (ModelPoint & { color: string })[];
  /** kind: set on a level that is named in words, and not by its short name. */
  levels: (LevelLine & { kind?: 'support' | 'resistance' })[];
  /** What stands out in the stock. It is drawn whatever is switched on, because it is why the chart was opened. */
  setup: SetupModel | null;
  /** The candles to count volume by price from; empty when it is off. */
  profile: Candle[];
  segments: { id: string; overlay: OverlaySwitch; color: string; dashed: boolean; data: ModelPoint[] }[];
  markers: { time: number; side: 'high' | 'low' }[];
  earnings: EarningsMark[];
}

const LEVELS_PER_SIDE = 2;
const QUARTER = 63;           // sessions of the rise that counts as momentum
const ROOM_BEFORE = 18;       // candles shown before the first one that matters, under the label of the line
const EARLY = 200;            // a touch older than this may stay out of the first view

const STRONG_SCORE = 3;   // such as three touches of this week, or more that are older

/** Whether the reader wants to see the level at a price, chosen in the menu of layers. */
export interface LevelChoice { price: number; on: boolean; }

export const isLevelAt = ({ origin, price, low, high }: Level, at: number): boolean => (origin === 'manual' ? at === price : at >= low && at <= high);

/**
 * The levels that matter now: the nearest ones on each side that are not weak, and every one that the owner added. The list
 * has them all.
 * A hidden one keeps its turn, so that hiding a level does not bring another onto the chart.
 */
function nearestLevels({ levels, hiddenLevels: hidden, readout: { close } }: TechnicalPageData): Set<Level> {
  const near = (kind: Level['kind']) => [...levels, ...hidden].filter((level) => level.kind === kind && level.origin === 'auto' && !level.weak)
    .sort((a, b) => Math.abs(a.price - close) - Math.abs(b.price - close)).slice(0, LEVELS_PER_SIDE);
  const chosen = new Set([...near('support'), ...near('resistance')]);
  return new Set(levels.filter((level) => level.origin === 'manual' || (level.kind === 'atPrice' && !level.weak) || chosen.has(level)));
}

export const keyLineId = ({ price }: KeyLine): string => `key-${price}`;

/** The lines of the setup. isCeiling: highs touch it, and not lows. */
export function keyLinesOf({ setup }: TechnicalPageData): { line: KeyLine; role: KeyLineRole; isCeiling: boolean }[] {
  return (setup?.events ?? []).flatMap((event): ReturnType<typeof keyLinesOf> => {
    if (event.kind === 'break') {
      const isCeiling = event.direction === 'up';
      return [{ line: event.line, role: isCeiling ? 'brokenResistance' : 'brokenSupport', isCeiling }];
    }
    if (event.kind !== 'near') return [];
    const isCeiling = event.side === 'above';
    return [{ line: event.line, role: isCeiling ? 'resistance' : 'support', isCeiling }];
  });
}

/** A key line already stands for this level: with two lines at almost one price it is not clear which one is meant. */
function isCovered(level: Level, { price, touches }: KeyLine): boolean {
  const prices = [price, ...touches.map((touch) => touch.price)];
  if (level.origin === 'manual') return level.price === price;
  return level.low <= Math.max(...prices) && level.high >= Math.min(...prices);
}

/** Every level that can be drawn, highest first, and whether it is: as the reader chose, and otherwise when it matters now. */
export function levelsToChoose(page: TechnicalPageData, choices: LevelChoice[] = []): { level: Level; drawn: boolean }[] {
  const keys = keyLinesOf(page);
  const nearest = nearestLevels(page);
  const all = [...page.levels.map((level) => ({ level, hidden: false })), ...page.hiddenLevels.map((level) => ({ level, hidden: true }))];
  return all.filter(({ level }) => !keys.some(({ line }) => isCovered(level, line)))
    .map(({ level, hidden }) => ({ level, drawn: !hidden && (choices.find(({ price }) => isLevelAt(level, price))?.on ?? nearest.has(level)) }))
    .sort((a, b) => b.level.price - a.level.price);
}

/** What a chart without a choice of layers draws: with a setup only what it is about, and otherwise the averages and the volume. */
export function mainOverlays(page: TechnicalPageData): Set<OverlaySwitch> {
  const { setup, timeframe } = page;
  if (!setup || setup.events.length === 0 || timeframe !== '1d') {
    const shape = setup?.events.length ? null : clearShapeOf(page);
    return new Set<OverlaySwitch>([
      'sma200d', 'sma200w', 'ema21', 'ema9', 'volume', 'volumeProfile',
      ...(shape ? [shape.kind === 'channel' ? 'channel' as const : 'trendLines' as const] : []),
    ]);
  }
  return new Set<OverlaySwitch>(['volume', ...(setup.events.some(({ kind }) => kind === 'average' || kind === 'momentum') ? ['sma200d' as const] : [])]);
}

function setupModel(page: TechnicalPageData): SetupModel | null {
  const { candles, setup, timeframe, asOf } = page;
  if (!setup || setup.events.length === 0) return null;
  const keys = keyLinesOf(page);
  const lines = keys.map(({ line, role }) => ({ id: keyLineId(line), role, price: line.price, color: 'var(--setup)', strong: true, dashed: false, filled: true }));
  // Touches and events are days, which only a daily chart has a candle for.
  if (timeframe !== '1d') return { lines, zones: [], touches: [], marks: [], path: null, since: candles.length - 1 };

  const last = candles.length - 1;
  const places = new Map(candles.map(({ t }, i) => [t, i]));
  const touches = keys.flatMap(({ line, isCeiling }) => line.touches.filter(({ t }) => places.has(t))
    .map(({ t, price }) => ({ time: t, price, side: isCeiling ? 'above' as const : 'below' as const })));
  const beside = (i: number, side: 'above' | 'below') => ({ time: candles[i].t, price: side === 'above' ? candles[i].h : candles[i].l, side });
  const marks = setup.events.flatMap((event): EventMark[] => {
    if (event.kind === 'break' || event.kind === 'average') return [{ ...beside(last - event.daysAgo, event.direction === 'up' ? 'below' : 'above'), event }];
    if (event.kind === 'near') return [{ ...beside(last, event.side), event }];
    if (event.kind === 'momentum') return [{ ...beside(last, 'above'), event }];
    return [{ ...beside(asOf.complete ? last : last - 1, 'below'), event }];
  });
  // Two texts on one side of one candle would cover each other. The first event is the main one.
  const free = marks.filter((mark, i) => !marks.slice(0, i).some((other) => other.side === mark.side && Math.abs(places.get(other.time)! - places.get(mark.time)!) < 25));
  const start = Math.max(last - QUARTER, 0);
  const isRise = setup.events[0].kind === 'momentum';
  const early = touches.map(({ time }) => places.get(time)!).filter((i) => last - i <= EARLY);
  return {
    lines, touches, marks: free,
    zones: keys.flatMap(({ line }) => {
      const prices = line.touches.map((touch) => touch.price);
      return prices.length < 2 ? [] : [{ from: line.touches[0].t, top: Math.max(...prices), bottom: Math.min(...prices) }];
    }),
    path: isRise ? { from: { time: candles[start].t, price: candles[start].c }, to: { time: candles[last].t, price: candles[last].c } } : null,
    since: Math.max(0, Math.min(start - ROOM_BEFORE, ...early.map((i) => i - ROOM_BEFORE))),
  };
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

/** The nearest support and resistance, which the sentence over the chart is about, with their distance from the price. */
function nextLevels({ levels, readout: { nearestSupport, nearestResistance } }: TechnicalPageData): (Level & { distance: string })[] {
  return ([['support', nearestSupport], ['resistance', nearestResistance]] as const).flatMap(([kind, next]) => {
    const level = next && levels.find((one) => one.kind === kind && one.price === next.price);
    return level ? [{ ...level, distance: `${Math.abs(next.pctAway).toFixed(1)}%` }] : [];
  });
}

/**
 * reportedAt: when the company reported its results, in unix seconds. isMain: the chart is not of the reader's layers but of
 * its story, so without a setup it has the nearest level on each side, and of the trend lines only a clear one.
 */
export function buildChartModel(page: TechnicalPageData, on: Set<OverlaySwitch>, reportedAt: number[] = [], isMain = false, choices: LevelChoice[] = []): ChartModel {
  const { candles, channel } = page;
  const times = new Set(candles.map((c) => c.t));
  const names = levelNames(page.levels);
  const keys = keyLinesOf(page);
  const levels: (Level & { distance?: string })[] = isMain && keys.length === 0 && !page.setup?.events.length ? nextLevels(page) : !on.has('levels') ? []
    : levelsToChoose(page, choices).filter(({ drawn }) => drawn).map(({ level }) => level);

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

  const shape = isMain ? clearShapeOf(page) : null;
  const trendLines = !isMain ? page.trendLines : shape?.kind === 'trendLine' ? [shape.line] : [];
  const segments: ChartModel['segments'] = !on.has('trendLines') ? [] : trendLines.map(({ kind, from, to }) => ({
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
      ...(l.distance && { kind: l.kind === 'support' ? 'support' as const : 'resistance' as const, note: l.distance }),
    })),
    setup: setupModel(page),
    segments,
    profile: on.has('volumeProfile') ? candles : [],
    markers: on.has('pivots') ? page.pivots.filter((p) => times.has(p.t)).map((p) => ({ time: p.t, side: p.side })) : [],
    earnings: on.has('earnings')
      ? earningsCandles(reportedAt, candles, page.timeframe).map((time) => ({ time, low: candles.find((c) => c.t === time)!.l })) : [],
  };
}
