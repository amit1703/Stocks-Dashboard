import { STRONG_VOLUME, type Readout, type TrendState } from './types';

const LOW_VOLUME = 0.7;   // of the 50-day average
const NEAR_EDGE = 5;      // percent from the high or the low of the year

/** weakening: the averages still rise, and the price fell below the fast one. recovering: the other way round. */
export type Momentum = 'strong' | 'weakening' | 'recovering' | 'weak';
export type VolumeState = 'high' | 'normal' | 'low';
export type YearPlace = 'nearHigh' | 'upper' | 'middle' | 'lower' | 'nearLow';

/** The state of a stock in four words. Null where the history is too short. */
export interface Outlook { trend: TrendState | null; momentum: Momentum | null; volume: VolumeState | null; place: YearPlace; }

function momentumOf({ emaCross, pctFrom: { ema9 } }: Readout): Momentum | null {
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
    trend: trend.long ?? trend.medium,
    momentum: momentumOf(readout),
    volume: relVolume === null ? null : relVolume >= STRONG_VOLUME ? 'high' : relVolume <= LOW_VOLUME ? 'low' : 'normal',
    place: placeOf(readout),
  };
}
