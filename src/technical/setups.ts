import { analyzeDaily, levelsOf } from './assemble';
import { atr } from './indicators';
import { findPivots } from './pivots';
import type { Candle, Level, Mark, TechSettings } from './types';

const RECENT_BARS = 3;          // how long a break is shown, and over how long a price must have come nearer
const NEAR_RANGES = 0.5;        // how near counts as near, in average daily ranges
const UNUSUAL_VOLUME = 2;       // times the 50-day average
const EXTREME_CCI = 200;
const SHOWN_BARS = 63;          // three months, in the small chart
const PIVOT_LOOKBACK = 500;     // as for the levels of the chart page

export type SetupEvent =
  /** daysAgo: sessions since the first close on the new side. 0 is the last one. */
  | { kind: 'break'; of: 'level' | 'sma200d' | 'sma200w'; direction: 'up' | 'down'; price: number; daysAgo: number }
  /** side: where the price comes from. inside: it is already in the zone of the level. pctAway is measured as in Readout. */
  | { kind: 'near'; of: 'level' | 'sma200d'; side: 'below' | 'above'; price: number; pctAway: number; inside: boolean }
  | { kind: 'volume'; ratio: number }
  | { kind: 'momentum'; cci: number };

/** In the order in which they are shown. */
export const SETUP_GROUPS = ['breakout', 'nearBreakout', 'breakdown', 'nearSupport', 'unusual'] as const;
export type SetupGroup = typeof SETUP_GROUPS[number];

/** What makes the chart of a stock interesting now. The first event is the one that its group and `guide` are about. */
export interface Setup {
  group: SetupGroup; events: SetupEvent[]; close: number; changePct: number | null;
  closes: number[];                  // the last three months
  guide: (number | null)[] | null;   // the level or the average of the first event, one value for each close
}

type BreakEvent = Extract<SetupEvent, { kind: 'break' }>;
type NearEvent = Extract<SetupEvent, { kind: 'near' }>;
type Side = 'above' | 'below' | 'inside';
/** A price zone on every day: the same one for a level, and a moving one without width for an average. */
type Zone = (i: number) => { low: number; high: number } | null;

function sideOf(close: number, zone: ReturnType<Zone>): Side | null {
  if (!zone) return null;
  return close > zone.high ? 'above' : close < zone.low ? 'below' : 'inside';
}

/** The side the price was on before the recent days. Days inside the zone are passed over. */
function sideBefore(closes: number[], zone: Zone): Side | null {
  for (let i = closes.length - 1 - RECENT_BARS; i >= 0; i--) {
    const side = sideOf(closes[i], zone(i));
    if (side !== 'inside') return side;
  }
  return null;
}

/** The price is on the other side of the zone than it was before the recent days, and has stayed there. */
function breakOf(closes: number[], zone: Zone): Pick<BreakEvent, 'direction' | 'daysAgo'> | null {
  const last = closes.length - 1;
  const now = sideOf(closes[last], zone(last));
  const before = sideBefore(closes, zone);
  if (!now || !before || now === 'inside' || now === before) return null;
  let first = last;
  while (sideOf(closes[first - 1], zone(first - 1)) === now) first -= 1;
  return { direction: now === 'above' ? 'up' : 'down', daysAgo: last - first };
}

/** The price came nearer to the zone, from the side where it was, and is now next to it or in it. */
function nearOf(closes: number[], zone: Zone, range: number): Pick<NearEvent, 'side' | 'inside'> | null {
  const last = closes.length - 1;
  const base = last - RECENT_BARS;
  const side = sideBefore(closes, zone);
  if (!side || side === 'inside') return null;
  const distance = (i: number) => {
    const at = zone(i);
    return at && Math.max(0, side === 'below' ? at.low - closes[i] : closes[i] - at.high);
  };
  const now = sideOf(closes[last], zone(last));
  const [before, left] = [distance(base), distance(last)];
  if ((now !== side && now !== 'inside') || before === null || left === null) return null;
  return left <= NEAR_RANGES * range && left < before ? { side, inside: now === 'inside' } : null;
}

const zoneOf = ({ low, high }: Level): Zone => () => ({ low, high });

/** Of several levels passed at once the furthest is kept, because it stands for the others. */
function levelBreak(closes: number[], levels: Level[]): BreakEvent | null {
  const breaks = levels.flatMap((level): BreakEvent[] => {
    const found = breakOf(closes, zoneOf(level));
    return found ? [{ kind: 'break', of: 'level', price: level.price, ...found }] : [];
  }).sort((a, b) => a.price - b.price);
  return (breaks.at(-1)?.direction === 'up' ? breaks.at(-1) : breaks[0]) ?? null;
}

function groupOf(event: SetupEvent): SetupGroup {
  if (event.kind === 'break') return event.direction === 'up' ? 'breakout' : 'breakdown';
  if (event.kind === 'near') return event.side === 'below' ? 'nearBreakout' : 'nearSupport';
  return 'unusual';
}

/** null when nothing stands out. While the last bar is not complete, volume and CCI are those of the bar before it. */
export function findSetup(
  daily: Candle[], { settings, marks, complete }: { settings: TechSettings; marks: Mark[]; complete: boolean },
): Setup | null {
  const { chart, levels, readout } = analyzeDaily(daily, { settings, marks, resultsAt: [], complete });
  const { candles, lines } = chart;
  const closes = candles.map((bar) => bar.c);
  const { close } = readout;
  const average = (id: 'sma200d' | 'sma200w'): Zone => (i) => {
    const value = lines[id]?.[i]?.v ?? null;
    return value === null ? null : { low: value, high: value };
  };
  const events: SetupEvent[] = [];

  // A break is judged by the levels that were there before it: today's are already named for the new price.
  const before = daily.slice(0, -RECENT_BARS);
  const past = before.length === 0 ? []
    : levelsOf(before, findPivots(before, settings.pivotStrength, PIVOT_LOOKBACK), atr(before, 14)[before.length - 1], marks);
  const broken = levelBreak(closes, past);
  if (broken) events.push(broken);
  for (const id of ['sma200d', 'sma200w'] as const) {
    const found = breakOf(closes, average(id));
    if (found) events.push({ kind: 'break', of: id, price: average(id)(closes.length - 1)!.low, ...found });
  }

  const range = atr(daily, 14)[daily.length - 1];
  if (range !== null && closes.length > RECENT_BARS) {
    const near = (of: NearEvent['of'], price: number, zone: Zone): NearEvent[] => {
      const found = nearOf(closes, zone, range);
      return found ? [{ kind: 'near', of, price, pctAway: (price / close - 1) * 100, ...found }] : [];
    };
    const nearLevels = levels.flatMap((level) => near('level', level.price, zoneOf(level)))
      .sort((a, b) => Math.abs(a.pctAway) - Math.abs(b.pctAway));
    const sma200d = average('sma200d')(closes.length - 1);
    events.push(
      ...(['below', 'above'] as const).flatMap((side) => nearLevels.find((event) => event.side === side) ?? []),
      ...(sma200d ? near('sma200d', sma200d.low, average('sma200d')) : []),
    );
  }

  if (readout.relVolume !== null && readout.relVolume >= UNUSUAL_VOLUME) events.push({ kind: 'volume', ratio: readout.relVolume });
  if (readout.cci && Math.abs(readout.cci.value) >= EXTREME_CCI) events.push({ kind: 'momentum', cci: readout.cci.value });
  if (events.length === 0) return null;

  events.sort((a, b) => SETUP_GROUPS.indexOf(groupOf(a)) - SETUP_GROUPS.indexOf(groupOf(b)));
  const [first] = events;
  const shown = closes.slice(-SHOWN_BARS);
  return {
    group: groupOf(first), events, close, changePct: readout.changePct, closes: shown,
    guide: first.kind !== 'break' && first.kind !== 'near' ? null
      : first.of === 'level' ? shown.map(() => first.price)
        : lines[first.of]!.slice(-SHOWN_BARS).map((point) => point.v),
  };
}
