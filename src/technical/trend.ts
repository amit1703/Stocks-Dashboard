import type { Pivot, TrendState } from './types';

/** Up when the close is above the 9 EMA and that is above the 21 EMA; down when the order is reversed. */
export function shortTrend(close: number, ema9: number | null, ema21: number | null): TrendState | null {
  if (ema9 === null || ema21 === null) return null;
  if (close > ema9 && ema9 > ema21) return 'up';
  if (close < ema9 && ema9 < ema21) return 'down';
  return 'sideways';
}

/** Up when the last two pivot highs and the last two pivot lows both rise; down when both fall. Pivots are oldest first. */
export function mediumTrend(pivots: Pivot[]): TrendState | null {
  const lastTwo = (side: Pivot['side']) => pivots.filter((pivot) => pivot.side === side).slice(-2);
  const highs = lastTwo('high');
  const lows = lastTwo('low');
  if (highs.length < 2 || lows.length < 2) return null;
  const highChange = highs[1].price - highs[0].price;
  const lowChange = lows[1].price - lows[0].price;
  if (highChange > 0 && lowChange > 0) return 'up';
  if (highChange < 0 && lowChange < 0) return 'down';
  return 'sideways';
}

/** Up when the close is above a rising 200-day average; down when it is below a falling one. */
export function longTrend(close: number, sma200: number | null, slopePctPerMonth: number | null): TrendState | null {
  if (sma200 === null || slopePctPerMonth === null) return null;
  if (close > sma200 && slopePctPerMonth > 0) return 'up';
  if (close < sma200 && slopePctPerMonth < 0) return 'down';
  return 'sideways';
}
