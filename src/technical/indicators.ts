import type { Candle } from './types';

type Line = (number | null)[];

const DAY = 24 * 60 * 60;
const BARS_PER_MONTH = 21;

const typicalPrice = (candle: Candle) => (candle.h + candle.l + candle.c) / 3;
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

const newYorkDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });
const sessionOf = (t: number) => newYorkDate.format(t * 1000);

/** Counts weeks from Monday. Unix time began on a Thursday, three days into a week. */
const weekOf = (t: number) => Math.floor((t / DAY + 3) / 7);

/** Simple moving average. */
export function sma(values: number[], n: number): Line {
  return values.map((_, i) => (i < n - 1 ? null : mean(values.slice(i - n + 1, i + 1))));
}

/** Exponential moving average, starting from the plain average of the first n values. */
export function ema(values: number[], n: number): Line {
  const k = 2 / (n + 1);
  let previous = 0;
  return values.map((value, i) => {
    if (i < n - 1) return null;
    previous = i === n - 1 ? mean(values.slice(0, n)) : value * k + previous * (1 - k);
    return previous;
  });
}

/** Commodity channel index. null where the typical price did not move in the last n bars. */
export function cci(candles: Candle[], n: number): Line {
  const prices = candles.map(typicalPrice);
  return sma(prices, n).map((average, i) => {
    if (average === null) return null;
    const deviation = mean(prices.slice(i - n + 1, i + 1).map((price) => Math.abs(price - average)));
    // Averaging equal prices can leave a rounding error in place of a zero.
    if (deviation <= Math.abs(average) * 1e-12) return null;
    return (prices[i] - average) / (0.015 * deviation);
  });
}

/** Wilder's average true range: the first value is the mean of the first n true ranges. */
export function atr(candles: Candle[], n: number): Line {
  const ranges = candles.map(({ h, l }, i) => {
    if (i === 0) return h - l;
    const previousClose = candles[i - 1].c;
    return Math.max(h - l, Math.abs(h - previousClose), Math.abs(l - previousClose));
  });
  let previous = 0;
  return ranges.map((range, i) => {
    if (i < n - 1) return null;
    previous = i === n - 1 ? mean(ranges.slice(0, n)) : (previous * (n - 1) + range) / n;
    return previous;
  });
}

/** A running volume-weighted average price. null until some volume has traded. */
function runningVwap(): (candle: Candle) => number | null {
  let traded = 0;
  let volume = 0;
  return (candle) => {
    traded += typicalPrice(candle) * candle.v;
    volume += candle.v;
    return volume > 0 ? traded / volume : null;
  };
}

/** VWAP from the anchor on, null before it. All null when the anchor is not one of the candles. */
export function anchoredVwap(candles: Candle[], anchorIndex: number): Line {
  const next = runningVwap();
  return candles.map((candle, i) => (anchorIndex < 0 || i < anchorIndex ? null : next(candle)));
}

/** VWAP that restarts at each New York date. */
export function sessionVwap(intraday: Candle[]): Line {
  let session = '';
  let next = runningVwap();
  return intraday.map((candle) => {
    const date = sessionOf(candle.t);
    if (date !== session) {
      session = date;
      next = runningVwap();
    }
    return next(candle);
  });
}

/** For each coarse candle, the value at the last fine candle that starts before the coarse one ends
 *  (the next coarse candle's t, or t + lastBarSeconds for the last). null when there is none in its session. */
export function sampleAtBarEnds(coarse: Candle[], fine: Candle[], fineValues: Line, lastBarSeconds: number): Line {
  let last = -1;
  return coarse.map(({ t }, i) => {
    const end = coarse[i + 1]?.t ?? t + lastBarSeconds;
    while (last + 1 < fine.length && fine[last + 1].t < end) last += 1;
    return last >= 0 && sessionOf(fine[last].t) === sessionOf(t) ? fineValues[last] : null;
  });
}

/** Weekly values spread onto daily bars: each day gets the value of the last finished week before it. */
export function weeklyOnDaily(daily: Candle[], weekly: Candle[], weeklyValues: Line): Line {
  let last = -1;
  return daily.map(({ t }) => {
    while (last + 1 < weekly.length && weekOf(weekly[last + 1].t) < weekOf(t)) last += 1;
    return last >= 0 ? weeklyValues[last] : null;
  });
}

/** The change of a line over the month (21 bars) before bar i, in percent. */
export function slopePctPerMonth(line: Line, i: number): number | null {
  const now = line[i] ?? null;
  const before = line[i - BARS_PER_MONTH] ?? null;
  return now === null || !before ? null : (now / before - 1) * 100;
}
