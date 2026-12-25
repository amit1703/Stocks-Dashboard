import { analyzeDaily } from './assemble';
import { atr } from './indicators';
import { findPivots } from './pivots';
import { STRONG_VOLUME, type Candle, type Mark, type TechSettings } from './types';

const YEAR = 252;
const RECENT_BARS = 5;          // how long a break stays news, and over how long a price must have come nearer
const HELD_BARS = 63;           // a line counts when no close was beyond it for three months
const OWN_HELD_BARS = 10;       // the same for a line that the owner added
const TOUCH_RANGE = 1;          // how far short of the line a turn still touches it, in average daily ranges
const TOUCHES_APART = 15;       // sessions between the first touch and the last
const PULLBACK = 2;             // how far the price fell back between two touches, in average daily ranges
const YEAR_HIGH_AGE = 20;       // a high of the year is a line only after the price has stayed under it for a while
const YEAR_HIGH_PULLBACK = 3;
const CLEAR_BREAK = 0.25;       // how far beyond the line the price must be, in average daily ranges
const NEAR = 1;
const STRONG_DAY = 1;           // a move that confirms a break, in average daily ranges; STRONG_VOLUME does too
const AVERAGE_HELD_BARS = 40;   // sessions on one side of the 200-day average before a cross of it is news
const MOMENTUM_PCT = 20;        // the rise over three months
const MOMENTUM_FROM_HIGH = 5;   // percent under the highest close of the year
const UNUSUAL_VOLUME = 2;       // times the 50-day average
const SHOWN_BARS = 126;         // six months, in the small chart

/**
 * A price at which the market turned back: the ceiling of a breakout or the floor of a breakdown. It lies at the furthest
 * touch, so a close beyond it is beyond every one of them.
 * held: sessions without a close beyond it, a year at most. yearExtreme: it is the highest or the lowest price of the year.
 */
export interface KeyLine { price: number; touches: { t: number; price: number }[]; held: number; yearExtreme: boolean; own: boolean; }

export type SetupEvent =
  /** daysAgo: sessions since the first close beyond the line; 0 is the last one. volume: of that day against its average,
   *  null while the day is not over. pctAway: from the line to the price. */
  | { kind: 'break'; direction: 'up' | 'down'; line: KeyLine; daysAgo: number; pctAway: number; volume: number | null }
  /** side: of the line, seen from the price. recentPct: the move of the last five sessions. */
  | { kind: 'near'; side: 'above' | 'below'; line: KeyLine; pctAway: number; recentPct: number }
  | { kind: 'average'; direction: 'up' | 'down'; price: number; daysAgo: number; held: number }
  | { kind: 'momentum'; risePct: number; pctFromHigh: number }
  | { kind: 'volume'; ratio: number; movePct: number };

/** In the order in which they are shown. */
export const SETUP_GROUPS = ['breakout', 'nearBreakout', 'momentum', 'average', 'nearSupport', 'breakdown', 'unusual'] as const;
export type SetupGroup = typeof SETUP_GROUPS[number];

/** What makes the chart of a stock interesting now. The first event is the one that its group and `line` are about. */
export interface Setup { group: SetupGroup; events: SetupEvent[]; }

/** A setup as the list shows it, with what its small chart draws. */
export interface SetupChart extends Setup {
  close: number; changePct: number | null;
  closes: number[];                       // the last six months
  guide: (number | null)[] | null;        // the line or the average of the first event, one value for each close
  touches: { i: number; price: number }[];   // i: in closes
}

interface Wanted { settings: TechSettings; marks: Mark[]; complete: boolean; }

const pct = (value: number, base: number) => (value / base - 1) * 100;

/** Upside down, so that a floor is found and broken by the rules of a ceiling. */
const flip = (candles: Candle[]): Candle[] => candles.map(({ t, o, h, l, c, v }) => ({ t, o: -o, h: -l, l: -h, c: -c, v }));

/** Sessions before `end` without a close above the price, a year at most. */
function heldUnder(candles: Candle[], price: number, end: number): number {
  let held = 0;
  while (held < Math.min(YEAR, end) && candles[end - 1 - held].c <= price) held += 1;
  return held;
}

/**
 * The ceilings over the price just before the candle `end`: where the price turned down at least twice with a real fall in
 * between, the highest price of the year, and the owner's own lines. None was closed above in the last three months.
 */
function ceilings(candles: Candle[], end: number, range: number, strength: number, own: number[]): KeyLine[] {
  const lowest = (from: number, to: number) => Math.min(...candles.slice(from, to).map((bar) => bar.l));
  const start = Math.max(0, end - YEAR);
  const yearHigh = end >= YEAR ? Math.max(...candles.slice(start, end).map((bar) => bar.h)) : null;
  const turns = findPivots(candles.slice(0, end), strength, YEAR).filter((pivot) => pivot.side === 'high');

  const found = turns.flatMap(({ i, price }): KeyLine[] => {
    const held = heldUnder(candles, price, end);
    if (held < HELD_BARS || i < end - held) return [];
    const touches = turns.filter((turn) => turn.i >= end - held && turn.price <= price && turn.price >= price - TOUCH_RANGE * range);
    const [first, last] = [touches[0], touches[touches.length - 1]];
    const yearExtreme = price === yearHigh;
    const tested = last.i - first.i >= TOUCHES_APART && lowest(first.i, last.i) <= price - PULLBACK * range;
    const stood = yearExtreme && end - last.i > YEAR_HIGH_AGE && lowest(last.i, end) <= price - YEAR_HIGH_PULLBACK * range;
    return tested || stood ? [{ price, touches: touches.map(({ t, price: at }) => ({ t, price: at })), held, yearExtreme, own: false }] : [];
  });
  const added = own.flatMap((price): KeyLine[] => {
    const held = heldUnder(candles, price, end);
    return held >= OWN_HELD_BARS ? [{ price, touches: [], held, yearExtreme: false, own: true }] : [];
  });
  return [...found, ...added];
}

/** The highest ceiling that was closed above in the last days, with force, and that the price is still clearly above. */
function breakOf(candles: Candle[], ranges: (number | null)[], linesAt: (end: number) => KeyLine[], averageVolume: (number | null)[], complete: boolean) {
  const last = candles.length - 1;
  let best: { line: KeyLine; daysAgo: number; volume: number | null } | null = null;
  for (let daysAgo = 0; daysAgo < RECENT_BARS && last - daysAgo > 0; daysAgo++) {
    const day = last - daysAgo;
    const range = ranges[day - 1];
    if (range === null) break;
    const usual = averageVolume[day - 1];
    const volume = usual && (complete || daysAgo > 0) ? candles[day].v / usual : null;
    const strong = candles[day].c - candles[day - 1].c >= STRONG_DAY * range || (volume !== null && volume >= STRONG_VOLUME);
    if (!strong) continue;
    for (const line of linesAt(day)) {
      const stayed = candles.slice(day).every((bar) => bar.c > line.price);
      if (stayed && candles[last].c >= line.price + CLEAR_BREAK * range && (!best || line.price > best.line.price)) best = { line, daysAgo, volume };
    }
  }
  return best;
}

/** The nearest ceiling within a day's reach of a price that has been rising towards it. */
function nearOf(candles: Candle[], range: number, average: number | null, lines: KeyLine[]): KeyLine | null {
  const last = candles.length - 1;
  const { c } = candles[last];
  if (last < RECENT_BARS || c <= candles[last - RECENT_BARS].c || average === null || c <= average) return null;
  return lines.filter((line) => line.price >= c && line.price - c <= NEAR * range).sort((a, b) => a.price - b.price)[0] ?? null;
}

/** A close on the other side of the 200-day average, after a long time on one side of it. */
function crossOf(closes: number[], average: (number | null)[], range: number): Extract<SetupEvent, { kind: 'average' }> | null {
  const last = closes.length - 1;
  const above = (i: number) => (average[i] === null || i < 0 ? null : closes[i] > average[i]!);
  const now = above(last);
  if (now === null || Math.abs(closes[last] - average[last]!) < CLEAR_BREAK * range) return null;
  let first = last;
  while (above(first - 1) === now) first -= 1;
  let held = 0;
  while (held < YEAR && above(first - 1 - held) === !now) held += 1;
  if (last - first >= RECENT_BARS || held < AVERAGE_HELD_BARS) return null;
  return { kind: 'average', direction: now ? 'up' : 'down', price: average[last]!, daysAgo: last - first, held };
}

function groupOf(event: SetupEvent): SetupGroup {
  switch (event.kind) {
    case 'break': return event.direction === 'up' ? 'breakout' : 'breakdown';
    case 'near': return event.side === 'above' ? 'nearBreakout' : 'nearSupport';
    case 'volume': return 'unusual';
    default: return event.kind;
  }
}

/** null when nothing stands out. While the last bar is not complete, volume is that of the bar before it. */
export function findSetup(daily: Candle[], { settings, marks, complete }: Wanted): SetupChart | null {
  const { chart: { lines }, readout } = analyzeDaily(daily, { settings, marks, complete });
  const last = daily.length - 1;
  const ranges = atr(daily, 14);
  const range = ranges[last];
  if (range === null) return null;

  const { close } = readout;
  const closes = daily.map((bar) => bar.c);
  /** A line of the chart covers its last candles only; this one has a value for every candle. */
  const onDaily = (id: 'sma200d' | 'ema21' | 'volumeAvg50') => {
    const values = lines[id]!.map((point) => point.v);
    return [...Array<null>(daily.length - values.length).fill(null), ...values];
  };
  const [sma200d, ema21, averageVolume] = [onDaily('sma200d'), onDaily('ema21'), onDaily('volumeAvg50')];
  const pricesOf = (kind: Mark['kind']) => marks.filter((mark) => mark.kind === kind).map((mark) => mark.value);
  const [own, hidden] = [pricesOf('level'), pricesOf('hiddenLevel')];
  const events: SetupEvent[] = [];

  for (const direction of ['up', 'down'] as const) {
    const sign = direction === 'up' ? 1 : -1;
    const candles = direction === 'up' ? daily : flip(daily);
    const upright = (line: KeyLine): KeyLine => ({ ...line, price: sign * line.price, touches: line.touches.map(({ t, price }) => ({ t, price: sign * price })) });
    const isHidden = ({ price, touches }: KeyLine) => {
      const nearest = Math.min(price, ...touches.map((touch) => touch.price));
      return hidden.some((at) => sign * at <= price && sign * at >= nearest);
    };
    const linesAt = (end: number) => ceilings(candles, end, ranges[end - 1]!, settings.pivotStrength, own.map((price) => sign * price))
      .filter((line) => line.own || !isHidden(line));

    const broken = breakOf(candles, ranges, linesAt, averageVolume, complete);
    if (broken) {
      const line = upright(broken.line);
      events.push({ kind: 'break', direction, line, daysAgo: broken.daysAgo, pctAway: pct(close, line.price), volume: broken.volume });
    }
    const next = nearOf(candles, range, ema21[last] === null ? null : sign * ema21[last], linesAt(daily.length));
    if (next) {
      const line = upright(next);
      events.push({
        kind: 'near', side: direction === 'up' ? 'above' : 'below', line, pctAway: pct(line.price, close),
        recentPct: pct(close, closes[last - RECENT_BARS]),
      });
    }
  }

  const cross = crossOf(closes, sma200d, range);
  if (cross) events.push(cross);

  if (last >= YEAR) {
    const risePct = pct(close, closes[last - HELD_BARS]);
    const pctFromHigh = pct(close, Math.max(...closes.slice(-YEAR)));
    const rising = readout.trend.long === 'up' && ema21[last] !== null && close > ema21[last];
    if (rising && risePct >= MOMENTUM_PCT && pctFromHigh >= -MOMENTUM_FROM_HIGH) events.push({ kind: 'momentum', risePct, pctFromHigh });
  }
  const finished = complete ? last : last - 1;
  if (finished > 0 && readout.relVolume !== null && readout.relVolume >= UNUSUAL_VOLUME) {
    events.push({ kind: 'volume', ratio: readout.relVolume, movePct: pct(closes[finished], closes[finished - 1]) });
  }
  if (events.length === 0) return null;

  events.sort((a, b) => SETUP_GROUPS.indexOf(groupOf(a)) - SETUP_GROUPS.indexOf(groupOf(b)));
  const [first] = events;
  const shown = daily.slice(-SHOWN_BARS);
  const line = 'line' in first ? first.line : null;
  return {
    group: groupOf(first), events, close, changePct: readout.changePct, closes: shown.map((bar) => bar.c),
    guide: line ? shown.map(() => line.price) : first.kind === 'average' ? sma200d.slice(-SHOWN_BARS) : null,
    touches: (line?.touches ?? []).flatMap(({ t, price }) => {
      const i = shown.findIndex((bar) => bar.t === t);
      return i < 0 ? [] : [{ i, price }];
    }),
  };
}
