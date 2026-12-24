import type { Candle, Channel } from './types';

const BARS_PER_MONTH = 21;
const ROUNDING = 1e-9;   // of the price; a narrower channel is a straight line

/**
 * A straight line fitted to the last `bars` closes by least squares, with parallel lines two standard deviations of
 * the misfit away. null when the history is too short, the price is flat, or the line explains less than `minR2` of
 * the movement.
 */
export function fitChannel(candles: Candle[], bars: number, minR2 = 0.5): Channel | null {
  if (candles.length < bars) return null;
  const window = candles.slice(candles.length - bars);
  const closes = window.map((candle) => candle.c);
  if (closes.every((close) => close === closes[0])) return null;

  const meanIndex = (bars - 1) / 2;
  const meanClose = closes.reduce((sum, close) => sum + close, 0) / bars;
  let covariance = 0;
  let indexSpread = 0;
  let closeSpread = 0;
  closes.forEach((close, i) => {
    covariance += (i - meanIndex) * (close - meanClose);
    indexSpread += (i - meanIndex) ** 2;
    closeSpread += (close - meanClose) ** 2;
  });
  const slope = covariance / indexSpread;
  const midAt = (i: number) => meanClose + slope * (i - meanIndex);
  const misfit = closes.reduce((sum, close, i) => sum + (close - midAt(i)) ** 2, 0);

  const r2 = 1 - misfit / closeSpread;
  if (r2 < minR2) return null;

  const lastClose = closes[bars - 1];
  const from = midAt(0);
  const to = midAt(bars - 1);
  const width = 2 * Math.sqrt(misfit / bars);
  const halfWidth = width > lastClose * ROUNDING ? width : 0;
  return {
    bars, halfWidth, r2,
    from: { t: window[0].t, mid: from },
    to: { t: window[bars - 1].t, mid: to },
    slopePctPerMonth: (slope * BARS_PER_MONTH / lastClose) * 100,
    position: halfWidth === 0 ? 0.5 : (lastClose - (to - halfWidth)) / (2 * halfWidth),
  };
}
