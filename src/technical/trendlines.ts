import type { Candle, Pivot, TrendLine } from './types';

const LOOKBACK_BARS = 250;
const MIN_BARS_APART = 10;
const BREAK_ATR = 0.5;        // a close this far past the line breaks it
const TOUCH_ATR = 0.25;       // a pivot this near the line touches it
const MAX_DISTANCE = 0.15;    // of the line today from the last close
const BARS_PER_MONTH = 21;

/** The best line of one kind: most touches, then the earlier first pivot, then the later second one. */
function bestLine(kind: TrendLine['kind'], candles: Candle[], pivots: Pivot[], atr: number): TrendLine | null {
  const lastIndex = candles.length - 1;
  const lastClose = candles[lastIndex].c;
  const sign = kind === 'up' ? 1 : -1;   // an uptrend line lies under the price, a downtrend line above it
  let best: TrendLine | null = null;

  for (const [n, first] of pivots.entries()) {
    let bestOfFirst: TrendLine | null = null;
    for (const second of pivots.slice(n + 1)) {
      if (second.i - first.i < MIN_BARS_APART || (second.price - first.price) * sign <= 0) continue;
      const slope = (second.price - first.price) / (second.i - first.i);
      const lineAt = (i: number) => first.price + slope * (i - first.i);

      const valueNow = lineAt(lastIndex);
      if (Math.abs(valueNow / lastClose - 1) > MAX_DISTANCE) continue;
      const broken = candles.slice(first.i).some((bar, k) => (bar.c - lineAt(first.i + k)) * sign < -BREAK_ATR * atr);
      if (broken) continue;

      const touches = pivots.slice(n).filter((pivot) => Math.abs(pivot.price - lineAt(pivot.i)) <= TOUCH_ATR * atr).length;
      if (bestOfFirst && touches < bestOfFirst.touches) continue;
      bestOfFirst = {
        kind, touches, valueNow,
        from: { t: first.t, price: first.price },
        to: { t: candles[lastIndex].t, price: valueNow },
        slopePctPerMonth: (slope * BARS_PER_MONTH / lastClose) * 100,
      };
    }
    if (bestOfFirst && (!best || bestOfFirst.touches > best.touches)) best = bestOfFirst;
  }
  return best;
}

/**
 * At most one uptrend line, through rising pivot lows, and one downtrend line, through falling pivot highs, that no
 * close has broken. `candles` must be the array the pivots were found in, because Pivot.i is an index into it.
 */
export function findTrendLines(candles: Candle[], pivots: Pivot[], atr: number): TrendLine[] {
  const recent = pivots.filter((pivot) => pivot.i >= candles.length - LOOKBACK_BARS).sort((a, b) => a.i - b.i);
  if (candles.length === 0 || recent.length < 2) return [];
  return [
    bestLine('up', candles, recent.filter((pivot) => pivot.side === 'low'), atr),
    bestLine('down', candles, recent.filter((pivot) => pivot.side === 'high'), atr),
  ].filter((line) => line !== null);
}
