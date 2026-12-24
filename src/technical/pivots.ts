import type { Candle, Pivot } from './types';

/**
 * The turning points of the price, oldest first: a high above the `strength` bars before it and not below the
 * `strength` bars after it, and the mirror of that for lows. A pivot is therefore known only `strength` bars later.
 * `lookback` keeps the pivots of the last bars; `i` is counted from the first candle given in any case.
 */
export function findPivots(candles: Candle[], strength: number, lookback = candles.length): Pivot[] {
  const pivots: Pivot[] = [];
  const first = Math.max(strength, candles.length - lookback);
  for (let i = first; i < candles.length - strength; i++) {
    const { t, h, l } = candles[i];
    const before = candles.slice(i - strength, i);
    const after = candles.slice(i + 1, i + strength + 1);
    if (before.every((bar) => h > bar.h) && after.every((bar) => h >= bar.h)) pivots.push({ i, t, side: 'high', price: h });
    if (before.every((bar) => l < bar.l) && after.every((bar) => l <= bar.l)) pivots.push({ i, t, side: 'low', price: l });
  }
  return pivots;
}
