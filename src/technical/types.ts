import type { Lang } from '@/src/i18n/lang';
import type { Notice } from '@/src/contract/types';
import type { Setup } from './setups';

export type Timeframe = '1d' | '4h' | '1h';            // what a chart can show
export type FetchInterval = '1d' | '1h' | '5m';        // what a source is asked for
/** t: unix seconds. For daily and weekly candles it is 00:00 UTC of the New York session date (the week's first
 *  session for a weekly one). For intraday candles it is the real start of the bar. */
export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number; }
export type CandleSourceId = 'yahoo' | 'twelvedata' | 'sample';
/** null when the source does not know the symbol. Throws when it cannot be reached or answers nonsense. */
export interface CandleSource { id: CandleSourceId; fetchCandles(ticker: string, interval: FetchInterval): Promise<Candle[] | null>; }

export interface LinePoint { t: number; v: number | null; }
export const LINE_IDS = ['sma200d', 'sma200w', 'ema21', 'ema9', 'volumeAvg50', 'cci20'] as const;
export type LineId = typeof LINE_IDS[number];
/** A VWAP that the owner started at a candle. */
export interface AnchoredVwap { id: string; anchorT: number; points: LinePoint[]; last: number | null; markId: number; }

/** i counts from the start of the whole daily history, which is longer than the candles of a page. To find the bar on a page, use t. */
export interface Pivot { i: number; t: number; side: 'high' | 'low'; price: number; }
export interface Level { id: string; kind: 'support' | 'resistance' | 'atPrice'; price: number; low: number; high: number;
  touches: Pivot[]; score: number; origin: 'auto' | 'manual'; markId?: number;
  weak?: true; }   // the price did not clearly turn there twice within the last year
export interface TrendLine { kind: 'up' | 'down'; from: { t: number; price: number }; to: { t: number; price: number };
  valueNow: number; touches: number; slopePctPerMonth: number; }   // `to` is on the last bar; a month is 21 bars
export interface Channel { bars: number; from: { t: number; mid: number }; to: { t: number; mid: number };
  halfWidth: number; slopePctPerMonth: number; r2: number; position: number; }   // position: 0 lower line, 1 upper line
export type TrendState = 'up' | 'down' | 'sideways';

export interface Readout {
  close: number; changePct: number | null;
  pctFrom: Record<'sma200d' | 'sma200w' | 'ema21' | 'ema9', number | null>;   // (close / line − 1) × 100
  sma200dSlopePctPerMonth: number | null;
  emaCross: { state: 'above' | 'below'; barsSince: number } | null;            // EMA 9 against EMA 21
  cci: { value: number; zone: 'overbought' | 'oversold' | 'neutral' } | null;  // above +100, below −100
  relVolume: number | null;                                                    // volume / its 50-bar average
  trend: { short: TrendState | null; medium: TrendState | null; long: TrendState | null };
  high52w: { price: number; pctAway: number }; low52w: { price: number; pctAway: number };
  nearestSupport: { price: number; pctAway: number; touches: number } | null;
  nearestResistance: { price: number; pctAway: number; touches: number } | null;
  channelPosition: number | null;
  avwaps: { anchorT: number; pctAway: number }[];
}

export const PIVOT_STRENGTHS = [3, 5, 8] as const;
export const CHANNEL_BARS = [60, 120, 250] as const;
export interface TechSettings { pivotStrength: typeof PIVOT_STRENGTHS[number]; channelBars: typeof CHANNEL_BARS[number]; }
export const DEFAULT_SETTINGS: TechSettings = { pivotStrength: 5, channelBars: 120 };

/** Volume that confirms a break, against its 50-day average. It is here because the texts, which every page loads, need it too. */
export const STRONG_VOLUME = 1.3;

export interface TechnicalPageData {
  ticker: string; name: string; currency: string; timeframe: Timeframe;
  candles: Candle[];                                  // oldest first: '1d' last 1,260; '4h' and '1h' all (about 2 years)
  lines: Partial<Record<LineId, LinePoint[]>>;        // each as long as candles, same t
  anchoredVwaps: AnchoredVwap[];                      // on '4h' and '1h', only anchors inside the hourly history
  levels: Level[]; hiddenLevels: Level[];             // hiddenLevels: found, and hidden by the owner
  pivots: Pivot[];                   // pivots: '1d' only
  trendLines: TrendLine[]; channel: Channel | null;   // '1d' only
  readout: Readout;                                   // always from daily candles
  setup: Setup | null;                                // what stands out now, as in the list of interesting charts; from daily candles
  settings: TechSettings;
  asOf: { t: number; complete: boolean };             // the last bar, and whether its session has ended
  source: CandleSourceId; fetchedAt: string; notices: Notice[];
}
export type MarkKind = 'anchor' | 'level' | 'hiddenLevel';      // value: unix seconds for 'anchor', a price otherwise
export interface Mark { id: number; ticker: string; kind: MarkKind; value: number; }
export type Stance = 'bullish' | 'neutral' | 'bearish';
export interface Opinion { stance: Stance; summary: string; trend: string; momentum: string; volume: string; levels: string;
  watchFor: string; lang: Lang; model: string; asOfT: number; createdAt: string; }
