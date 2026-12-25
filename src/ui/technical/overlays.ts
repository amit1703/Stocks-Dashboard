import type { LineId, Timeframe } from '@/src/technical/types';

export const OVERLAY_IDS = ['sma200d', 'sma200w', 'ema21', 'ema9', 'levels', 'volumeProfile', 'volume', 'cci20', 'earnings', 'trendLines', 'channel', 'pivots', 'anchoredVwap'] as const;
export type OverlaySwitch = typeof OVERLAY_IDS[number];

const UP_AND_DOWN = 'linear-gradient(90deg, var(--candle-up) 50%, var(--candle-down) 50%)';

/** CSS backgrounds for the dot of each switch; a plain colour is also the colour of the line. The owner chose those of the averages and CCI. */
export const OVERLAY_COLORS: Record<OverlaySwitch, string> = {
  sma200w: '#f5222d',
  sma200d: '#ff7a9e',
  ema21: '#f7d038',
  ema9: '#a66bff',
  levels: UP_AND_DOWN,
  volumeProfile: 'linear-gradient(90deg, var(--muted) 50%, var(--candle-up) 50%)',
  volume: UP_AND_DOWN,
  cci20: '#f7d038',
  earnings: '#5b9dff',
  trendLines: 'var(--text)',
  channel: 'var(--muted)',
  pivots: 'var(--text)',
  anchoredVwap: '#4cc3d9',
};

export interface LineStyle { overlay: OverlaySwitch; color: string; pane: 'price' | 'volume' | 'cci'; width: 1 | 2; dashed?: true; }

/** The switch that shows or hides a line, and how it is drawn. The long averages are twice as thick as the short ones. */
export const LINE_STYLE: Record<LineId, LineStyle> = {
  sma200d: { overlay: 'sma200d', color: OVERLAY_COLORS.sma200d, pane: 'price', width: 2 },
  sma200w: { overlay: 'sma200w', color: OVERLAY_COLORS.sma200w, pane: 'price', width: 2 },
  ema21: { overlay: 'ema21', color: OVERLAY_COLORS.ema21, pane: 'price', width: 1 },
  ema9: { overlay: 'ema9', color: OVERLAY_COLORS.ema9, pane: 'price', width: 1 },
  volumeAvg50: { overlay: 'volume', color: '#8a909c', pane: 'volume', width: 1, dashed: true },
  cci20: { overlay: 'cci20', color: OVERLAY_COLORS.cci20, pane: 'cci', width: 1 },
};

const DAILY_ONLY: OverlaySwitch[] = ['sma200d', 'sma200w', 'trendLines', 'channel', 'pivots'];

/** Long averages and trend lines are drawn on daily candles only. Anchored VWAP has a switch once the owner has started one. */
export const overlaysFor = (timeframe: Timeframe, hasAnchors: boolean): OverlaySwitch[] =>
  OVERLAY_IDS.filter((id) => (id !== 'anchoredVwap' || hasAnchors) && (timeframe === '1d' || !DAILY_ONLY.includes(id)));

/** The first view is calm: what is drawn over the candles beyond the averages and the nearest levels waits for its switch. */
export const DEFAULT_ON: OverlaySwitch[] = OVERLAY_IDS.filter((id) => !['trendLines', 'channel', 'pivots'].includes(id));
