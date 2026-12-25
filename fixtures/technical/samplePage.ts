import { loadSamplePage } from '@/fixtures';
import { companyName } from '@/src/companies/names';
import {
  DEFAULT_SETTINGS, type AnchoredVwap, type Candle, type Channel, type Level, type LinePoint, type Opinion,
  type Pivot, type Readout, type TechnicalPageData, type Timeframe, type TrendLine,
} from '@/src/technical/types';
import { findSetup } from '@/src/technical/setups';
import { syntheticDaily } from './synthetic';

// PLACEHOLDERS. The candles are invented, and the overlays only have the right shape and a believable size: none follows
// the rules of the design. The real calculations are in src/technical/.

const SHOWN_DAILY = 1260;
const SESSIONS = 30;
const YEAR = 250;
const HOUR = 60 * 60;
const FIRST_BAR = 14.5 * HOUR;   // 09:30 New York in UTC. All 30 sessions are in winter time.

const pct = (value: number, base: number) => (value / base - 1) * 100;
const lerp = (from: number, to: number, share: number) => from + (to - from) * share;
const minBy = <T>(items: T[], value: (item: T) => number) => items.reduce((best, x) => (value(x) < value(best) ? x : best));

// ---- candles -------------------------------------------------------------------------------------

/** Seven hourly candles that walk evenly from the open of a day to its close, and touch its high and low once. */
function splitDay(day: Candle): Candle[] {
  return Array.from({ length: 7 }, (_, i) => {
    const o = lerp(day.o, day.c, i / 7);
    const c = lerp(day.o, day.c, (i + 1) / 7);
    return {
      t: day.t + FIRST_BAR + i * HOUR, o, c,
      h: i === 2 ? day.h : Math.max(o, c),
      l: i === 5 ? day.l : Math.min(o, c),
      v: Math.round(day.v / 7),
    };
  });
}

const join = (bars: Candle[]): Candle => ({
  t: bars[0].t, o: bars[0].o, c: bars[bars.length - 1].c,
  h: Math.max(...bars.map((b) => b.h)), l: Math.min(...bars.map((b) => b.l)),
  v: bars.reduce((sum, b) => sum + b.v, 0),
});

function candlesFor(daily: Candle[], timeframe: Timeframe): Candle[] {
  if (timeframe === '1d') return daily.slice(-SHOWN_DAILY);
  const sessions = daily.slice(-SESSIONS).map(splitDay);
  return timeframe === '1h' ? sessions.flat() : sessions.flatMap((bars) => [join(bars.slice(0, 4)), join(bars.slice(4))]);
}

// ---- overlays ------------------------------------------------------------------------------------

/** The plain average of the last n values, null before there are n. */
function average(candles: Candle[], n: number, valueOf: (c: Candle) => number = (c) => c.c): LinePoint[] {
  let sum = 0;
  return candles.map((candle, i) => {
    sum += valueOf(candle);
    if (i >= n) sum -= valueOf(candles[i - n]);
    return { t: candle.t, v: i >= n - 1 ? sum / n : null };
  });
}

/** Every price line is an average of the closes with its own length. */
function linesFor(daily: Candle[], candles: Candle[], timeframe: Timeframe): TechnicalPageData['lines'] {
  const own = timeframe === '1d' ? daily : candles;
  const shown = (points: LinePoint[]) => points.slice(-candles.length);
  const base = average(own, 20);
  return {
    ema21: shown(average(own, 21)),
    ema9: shown(average(own, 9)),
    volumeAvg50: shown(average(own, 50, (c) => c.v)),
    // Not CCI: the distance from an average, stretched to the usual range of CCI.
    cci20: shown(base.map(({ t, v }, i) => ({ t, v: v === null ? null : pct(own[i].c, v) * 40 }))),
    ...(timeframe === '1d'
      ? { sma200d: shown(average(own, 200)), sma200w: shown(average(own, 1000)) }
      : {}),
  };
}

/** The average of the closes since the anchor. */
function anchored(candles: Candle[], markId: number, anchorT: number): AnchoredVwap {
  let sum = 0;
  let count = 0;
  const points = candles.map(({ t, c }) => {
    if (t < anchorT) return { t, v: null };
    sum += c;
    count += 1;
    return { t, v: sum / count };
  });
  return { id: `anchor-${markId}`, anchorT, points, last: points[points.length - 1].v, markId };
}

function anchorsFor(daily: Candle[], candles: Candle[], timeframe: Timeframe): AnchoredVwap[] {
  const recent = daily[daily.length - 25].t;
  const inRange = candles.find((c) => c.t >= recent)!.t;
  const firstOfYear = daily.find((c) => c.t >= Date.UTC(2026, 0, 1) / 1000)!.t;
  return [...(timeframe === '1d' ? [anchored(candles, 1, firstOfYear)] : []), anchored(candles, 2, inRange)];
}

/** The highest high and the lowest low of every 25 bars of the last 250. */
function pivotsOf(daily: Candle[]): Pivot[] {
  const pivots: Pivot[] = [];
  for (let start = daily.length - YEAR; start < daily.length; start += 25) {
    const bars = daily.slice(start, start + 25).map((candle, k) => ({ i: start + k, candle }));
    const high = minBy(bars, (b) => -b.candle.h);
    const low = minBy(bars, (b) => b.candle.l);
    pivots.push(
      { i: high.i, t: high.candle.t, side: 'high', price: high.candle.h },
      { i: low.i, t: low.candle.t, side: 'low', price: low.candle.l },
    );
  }
  return pivots.sort((a, b) => a.i - b.i);
}

/** A support at the 20th percentile of the last 250 closes, and a resistance at the highest of them. */
function levelsOf(daily: Candle[], pivots: Pivot[]): Level[] {
  const closes = daily.slice(-YEAR).map((c) => c.c).sort((a, b) => a - b);
  const level = (kind: 'support' | 'resistance', price: number): Level => ({
    id: `${kind}-${price.toFixed(2)}`, kind, price, low: price * 0.995, high: price * 1.005,
    touches: pivots.filter((p) => p.side === (kind === 'support' ? 'low' : 'high'))
      .sort((a, b) => Math.abs(a.price - price) - Math.abs(b.price - price)).slice(0, 3).sort((a, b) => a.i - b.i),
    score: kind === 'support' ? 1.8 : 1.2, origin: 'auto',
  });
  return [level('resistance', closes[closes.length - 1]), level('support', closes[YEAR * 0.2])];
}

/** From the lowest low of the last 250 bars to the low of the last bar. */
function trendLineOf(daily: Candle[]): TrendLine {
  const last = daily[daily.length - 1];
  const lowest = minBy(daily.slice(-YEAR), (c) => c.l);
  const bars = daily.length - 1 - daily.indexOf(lowest);
  return {
    kind: 'up', from: { t: lowest.t, price: lowest.l }, to: { t: last.t, price: last.l },
    valueNow: last.l, touches: 3, slopePctPerMonth: ((last.l - lowest.l) / bars) * 21 / last.c * 100,
  };
}

/** From the first to the last close of the last 120 bars. */
function channelOf(daily: Candle[]): Channel {
  const { channelBars: bars } = DEFAULT_SETTINGS;
  const [first, last] = [daily[daily.length - bars], daily[daily.length - 1]];
  return {
    bars, from: { t: first.t, mid: first.c }, to: { t: last.t, mid: last.c }, halfWidth: last.c * 0.05,
    slopePctPerMonth: ((last.c - first.c) / (bars - 1)) * 21 / last.c * 100, r2: 0.64, position: 0.5,
  };
}

/** Prices and distances come from the candles; the rest are constants. */
function readoutOf(daily: Candle[], levels: Level[], channel: Channel): Readout {
  const { c: close } = daily[daily.length - 1];
  const year = daily.slice(-252);
  const away = (price: number) => ({ price, pctAway: pct(price, close) });
  const nearest = (kind: Level['kind']) => {
    const level = levels.find((l) => l.kind === kind);
    return level ? { ...away(level.price), touches: level.touches.length } : null;
  };
  return {
    close, changePct: pct(close, daily[daily.length - 2].c),
    pctFrom: { sma200d: 8.137, sma200w: 31.462, ema21: 1.254, ema9: -0.318 },
    sma200dSlopePctPerMonth: 1.127,
    emaCross: { state: 'above', barsSince: 14 },
    cci: { value: 62.418, zone: 'neutral' },
    relVolume: 0.914,
    trend: { short: 'sideways', medium: 'up', long: 'up' },
    high52w: away(Math.max(...year.map((c) => c.h))), low52w: away(Math.min(...year.map((c) => c.l))),
    nearestSupport: nearest('support'), nearestResistance: nearest('resistance'),
    channelPosition: channel.position,
    avwaps: anchorsFor(daily, daily, '1d').map(({ anchorT, last }) => ({ anchorT, pctAway: pct(close, last!) })),
  };
}

/** Invented reports: every 63rd session of the last year and a half, at 16:20 New York. */
export function sampleEarnings(): number[] {
  const daily = syntheticDaily();
  return Array.from({ length: 6 }, (_, i) => daily[daily.length - 25 - i * 63].t + 21 * HOUR + 20 * 60);
}

// ---- the samples ---------------------------------------------------------------------------------

/** The same invented prices for every ticker. A new object each time, so a test can change what it gets. */
export function samplePage(ticker: string, timeframe: Timeframe): TechnicalPageData {
  const daily = syntheticDaily();
  const candles = candlesFor(daily, timeframe);
  const isDaily = timeframe === '1d';
  const pivots = pivotsOf(daily);
  const levels = levelsOf(daily, pivots);
  const channel = channelOf(daily);
  const setup = findSetup(daily, { settings: DEFAULT_SETTINGS, marks: [], complete: true });
  return {
    ticker: ticker.toUpperCase(), name: companyName(ticker, loadSamplePage(ticker)?.company.name ?? ticker.toUpperCase()), currency: 'USD', timeframe,
    candles, lines: linesFor(daily, candles, timeframe), anchoredVwaps: anchorsFor(daily, candles, timeframe),
    levels, hiddenLevels: [], pivots: isDaily ? pivots : [],
    trendLines: isDaily ? [trendLineOf(daily)] : [], channel: isDaily ? channel : null,
    readout: readoutOf(daily, levels, channel), setup: setup && { group: setup.group, events: setup.events },
    settings: { ...DEFAULT_SETTINGS }, asOf: { t: candles[candles.length - 1].t, complete: true },
    source: 'sample', fetchedAt: '2026-12-24T21:30:00.000Z',
    notices: [{ level: 'warn', text: 'These are sample prices, not real ones.' }],
  };
}

export const sampleOpinion: Opinion = {
  stance: 'bullish',
  summary: 'The chart leans up on the longer horizons, with a pause in the last days.',
  trend: 'The price is above a rising 200-day average, while the short trend is sideways.',
  momentum: 'CCI is in its neutral range, so momentum is neither stretched nor weak.',
  volume: 'Volume is slightly below its 50-day average.',
  levels: 'The price sits closer to resistance than to support.',
  watchFor: 'A close below the 21-day average would weaken this reading.',
  lang: 'en', model: 'sample', asOfT: Date.UTC(2026, 11, 24) / 1000, createdAt: '2026-12-24T21:30:00.000Z',
};
