import { STRONG_VOLUME, type Channel, type Readout, type TechnicalPageData, type TrendLine, type TrendState } from './types';

const LOW_VOLUME = 0.7;   // of the 50-day average
const NEAR_EDGE = 5;      // percent from the high or the low of the year

// Most charts have some line or channel that fits. These limits leave about one stock in seven with one worth a mention.
const CLEAR_TOUCHES = 4;
const CLEAR_LINE_DAYS = 60;
const CLEAR_LINE_DISTANCE = 6;    // percent from the price to the line
const CLEAR_LINE_SLOPE = 1;       // percent a month; a flatter line says no more than a level does
const CLEAR_CHANNEL_FIT = 0.8;    // of the movement that the channel explains
const CLEAR_CHANNEL_WIDTH = 12;   // percent from its middle to its edge; a wider one holds any price
const CLEAR_CHANNEL_SLOPE = 2;

/** By the two fast averages. weakening: the averages still rise, and the price fell below the fast one. recovering: the other way round. */
export type ShortTerm = 'strong' | 'weakening' | 'recovering' | 'weak';
export type VolumeState = 'high' | 'normal' | 'low';
export type YearPlace = 'nearHigh' | 'upper' | 'middle' | 'lower' | 'nearLow';

/** The state of a stock in four words. Null where the history is too short. */
export interface Outlook { trend: { state: TrendState; horizon: 'long' | 'medium' } | null; shortTerm: ShortTerm | null; volume: VolumeState | null; place: YearPlace; }

function shortTermOf({ emaCross, pctFrom: { ema9 } }: Readout): ShortTerm | null {
  if (!emaCross || ema9 === null) return null;
  if (emaCross.state === 'above') return ema9 >= 0 ? 'strong' : 'weakening';
  return ema9 > 0 ? 'recovering' : 'weak';
}

function placeOf({ close, high52w, low52w }: Readout): YearPlace {
  const inRange = high52w.price > low52w.price ? (close - low52w.price) / (high52w.price - low52w.price) : 0.5;
  // In a year without much movement the price is near both ends, so the nearer one is named.
  if (inRange >= 0.5 && Math.abs(high52w.pctAway) <= NEAR_EDGE) return 'nearHigh';
  if (inRange < 0.5 && Math.abs(low52w.pctAway) <= NEAR_EDGE) return 'nearLow';
  return inRange > 2 / 3 ? 'upper' : inRange < 1 / 3 ? 'lower' : 'middle';
}

export function outlookOf(readout: Readout): Outlook {
  const { trend, relVolume } = readout;
  return {
    trend: trend.long ? { state: trend.long, horizon: 'long' } : trend.medium && { state: trend.medium, horizon: 'medium' },
    shortTerm: shortTermOf(readout),
    volume: relVolume === null ? null : relVolume >= STRONG_VOLUME ? 'high' : relVolume <= LOW_VOLUME ? 'low' : 'normal',
    place: placeOf(readout),
  };
}

export type ClearShape = { kind: 'trendLine'; line: TrendLine } | { kind: 'channel'; channel: Channel };

/** The one trend line or channel that the price has really followed, and still does. Null for most stocks. */
export function clearShapeOf({ candles, trendLines, channel, readout: { close } }: TechnicalPageData): ClearShape | null {
  const daysSince = (t: number) => candles.length - 1 - candles.findIndex((bar) => bar.t === t);
  const [line] = trendLines.filter(({ touches, from, valueNow, slopePctPerMonth }) => touches >= CLEAR_TOUCHES
    && daysSince(from.t) >= CLEAR_LINE_DAYS && Math.abs(valueNow / close - 1) * 100 <= CLEAR_LINE_DISTANCE
    && Math.abs(slopePctPerMonth) >= CLEAR_LINE_SLOPE).sort((a, b) => b.touches - a.touches);
  if (line) return { kind: 'trendLine', line };
  const isClear = channel && channel.r2 >= CLEAR_CHANNEL_FIT && (channel.halfWidth / close) * 100 <= CLEAR_CHANNEL_WIDTH
    && Math.abs(channel.slopePctPerMonth) >= CLEAR_CHANNEL_SLOPE && channel.position >= 0 && channel.position <= 1;
  return isClear ? { kind: 'channel', channel } : null;
}
