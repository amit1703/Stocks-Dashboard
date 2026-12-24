import type { LineId, Timeframe } from '@/src/technical/types';

export const OVERLAY_IDS = ['sma200d', 'sma200w', 'ema21', 'ema9', 'vwapSession', 'anchoredVwap', 'levels', 'trendLines', 'channel', 'pivots', 'volume', 'cci20'] as const;
export type OverlaySwitch = typeof OVERLAY_IDS[number];

const UP_AND_DOWN = 'linear-gradient(90deg, var(--pos) 50%, var(--neg) 50%)';

/**
 * CSS backgrounds for the dot of each switch; a plain colour is also the colour of the line. The lines that cross on
 * the price pane were checked on --bg to stay apart for colour-blind readers in every pair.
 */
export const OVERLAY_COLORS: Record<OverlaySwitch, string> = {
  sma200d: '#338ced',
  sma200w: '#b9a5ff',
  ema21: '#e76624',
  ema9: '#e3c04a',
  vwapSession: '#4cc3d9',
  anchoredVwap: '#e069a8',
  levels: UP_AND_DOWN,
  trendLines: 'var(--text)',
  channel: 'var(--muted)',
  pivots: 'var(--text)',
  volume: UP_AND_DOWN,
  cci20: '#c3c7cf',
};

/** The switch that shows or hides a line, and the line's colour. */
export const LINE_STYLE: Record<LineId, { overlay: OverlaySwitch; color: string; pane: 'price' | 'volume' | 'cci' }> = {
  sma200d: { overlay: 'sma200d', color: OVERLAY_COLORS.sma200d, pane: 'price' },
  sma200w: { overlay: 'sma200w', color: OVERLAY_COLORS.sma200w, pane: 'price' },
  ema21: { overlay: 'ema21', color: OVERLAY_COLORS.ema21, pane: 'price' },
  ema9: { overlay: 'ema9', color: OVERLAY_COLORS.ema9, pane: 'price' },
  vwapSession: { overlay: 'vwapSession', color: OVERLAY_COLORS.vwapSession, pane: 'price' },
  volumeAvg50: { overlay: 'volume', color: '#c3c7cf', pane: 'volume' },
  cci20: { overlay: 'cci20', color: OVERLAY_COLORS.cci20, pane: 'cci' },
};

const DAILY_ONLY: OverlaySwitch[] = ['sma200d', 'sma200w', 'trendLines', 'channel', 'pivots'];

/** A daily candle has one VWAP value, which is not a line. Long averages and trend lines are drawn on daily candles only. */
export const overlaysFor = (timeframe: Timeframe): OverlaySwitch[] =>
  OVERLAY_IDS.filter((id) => (timeframe === '1d' ? id !== 'vwapSession' : !DAILY_ONLY.includes(id)));

export const DEFAULT_ON: OverlaySwitch[] = OVERLAY_IDS.filter((id) => id !== 'pivots');
