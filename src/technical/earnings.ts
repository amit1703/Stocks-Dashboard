import { newYorkTime } from './candles';
import type { Candle, Timeframe } from './types';

const DAY = 86_400;
const LONGEST_BREAK = 5 * DAY;   // without a session, such as a weekend with a holiday

/**
 * The candles during which results came out, by the start of each. Results after the close belong to the day they came
 * out, so the price answers them on the next candle. Results on a day without trading go to the next session.
 */
export function earningsCandles(reportedAt: number[], candles: Candle[], timeframe: Timeframe): number[] {
  if (candles.length === 0) return [];
  // A daily candle is dated at 00:00 UTC of its session, and a finer one by the real start of its bar.
  const dayOf = ({ t }: Candle) => (timeframe === '1d' ? new Date(t * 1000).toISOString().slice(0, 10) : newYorkTime(t).date);
  const days = candles.map(dayOf);
  const found = reportedAt.flatMap((at) => {
    const { date } = newYorkTime(at);
    const first = days.findIndex((day) => day >= date);
    if (first < 0 || (first === 0 && days[0] !== date)) return [];
    if (days[first] !== date) return Date.parse(days[first]) - Date.parse(date) <= LONGEST_BREAK * 1000 ? [candles[first].t] : [];
    if (timeframe === '1d') return [candles[first].t];
    const during = candles.findLast((candle, i) => days[i] === date && candle.t <= at);
    return [(during ?? candles[first]).t];
  });
  return [...new Set(found)].sort((a, b) => a - b);
}
