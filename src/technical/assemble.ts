import { findAnchors, sessionDay, type Anchor } from './anchors';
import { aggregateFourHour, aggregateWeekly, sessionsOf } from './candles';
import { fitChannel } from './channel';
import { anchoredVwap, atr, cci, ema, sampleAtBarEnds, sessionVwap, sma, weeklyOnDaily } from './indicators';
import { findLevels, hideLevels, manualLevel } from './levels';
import { findPivots } from './pivots';
import { buildReadout, type DailyLines } from './readout';
import { findTrendLines } from './trendlines';
import type { AnchoredVwap, Candle, Level, LinePoint, Mark, Pivot, Readout, TechnicalPageData, TechSettings } from './types';

const SHOWN_DAILY = 1260;      // five years
const PIVOT_LOOKBACK = 500;
const LAST_BAR_SECONDS = { '1h': 3600, '4h': 4 * 3600 };

type Line = (number | null)[];
/** The parts of a page that depend on its timeframe. */
export type ChartPart = Pick<TechnicalPageData, 'candles' | 'lines' | 'anchoredVwaps' | 'pivots' | 'trendLines' | 'channel'>;
/** What daily candles say, whatever the timeframe of the page. */
export interface DailyAnalysis { chart: ChartPart; levels: Level[]; readout: Readout; anchors: Anchor[]; }

const closesOf = (candles: Candle[]) => candles.map((bar) => bar.c);
const volumesOf = (candles: Candle[]) => candles.map((bar) => bar.v);
const onCandles = (candles: Candle[], line: Line): LinePoint[] => candles.map(({ t }, i) => ({ t, v: line[i] }));

/** The levels of a daily history that ends at its last candle. `range` is the average true range there. */
export function levelsOf(daily: Candle[], pivots: Pivot[], range: number | null, marks: Mark[]): Level[] {
  const lastClose = daily[daily.length - 1].c;
  const values = (kind: Mark['kind']) => marks.filter((mark) => mark.kind === kind);
  const automatic = range === null ? [] : findLevels(pivots, { lastClose, atr: range, lastIndex: daily.length - 1 });
  return [
    ...hideLevels(automatic, values('hiddenLevel').map((mark) => mark.value)),
    ...values('level').map((mark) => manualLevel(mark.value, lastClose, mark.id)),
  ].sort((a, b) => b.price - a.price);
}

/** An anchor outside the candles is left out. */
function vwapFrom(candles: Candle[], { id, kind, t, markId }: Anchor): AnchoredVwap | null {
  const start = t < sessionDay(candles[0].t) ? -1 : candles.findIndex((bar) => bar.t >= t);
  if (start < 0) return null;
  const points = onCandles(candles, anchoredVwap(candles, start));
  return { id, kind, anchorT: candles[start].t, points, last: points[points.length - 1].v, ...(markId !== undefined && { markId }) };
}

/** Everything that is computed on the whole daily history, which must not be empty. */
export function analyzeDaily(
  daily: Candle[], { settings, marks, resultsAt, complete }: { settings: TechSettings; marks: Mark[]; resultsAt: string[]; complete: boolean },
): DailyAnalysis {
  const closes = closesOf(daily);
  const weekly = aggregateWeekly(daily);
  const lines: DailyLines = {
    sma200d: sma(closes, 200),
    sma200w: weeklyOnDaily(daily, weekly, sma(closesOf(weekly), 200)),
    ema21: ema(closes, 21),
    ema9: ema(closes, 9),
    volumeAvg50: sma(volumesOf(daily), 50),
    cci20: cci(daily, 20),
  };
  const range = atr(daily, 14)[daily.length - 1];
  const pivots = findPivots(daily, settings.pivotStrength, PIVOT_LOOKBACK);
  const levels = levelsOf(daily, pivots, range, marks);
  const channel = fitChannel(daily, settings.channelBars);
  const anchors = findAnchors(daily, resultsAt, marks);
  // A daily candle is the finest there is here, so an anchor at an hour starts with its day.
  const anchoredVwaps = anchors.map((anchor) => vwapFrom(daily, { ...anchor, t: sessionDay(anchor.t) })).filter((line) => line !== null);

  const tail = <T>(items: T[]) => items.slice(-SHOWN_DAILY);
  return {
    levels, anchors,
    readout: buildReadout(daily, lines, levels, channel, anchoredVwaps, pivots, complete),
    chart: {
      candles: tail(daily),
      lines: Object.fromEntries(Object.entries(lines).map(([id, line]) => [id, tail(onCandles(daily, line))])),
      anchoredVwaps: anchoredVwaps.map((line) => ({ ...line, points: tail(line.points) })),
      pivots, channel,
      trendLines: range === null ? [] : findTrendLines(daily, pivots, range),
    },
  };
}

/** VWAP of the session at the end of each candle: from 5-minute bars where they cover the session, else from hourly ones. */
function sessionVwapOn(candles: Candle[], hourly: Candle[], fiveMinute: Candle[], lastBarSeconds: number): Line {
  // The oldest session can be cut off at its start, and its VWAP would then begin too late.
  const opens = new Set(sessionsOf(hourly).map(([first]) => first.t));
  const fine = sessionsOf(fiveMinute).filter(([first]) => opens.has(first.t)).flat();
  const [precise, coarse] = [fine, hourly].map((bars) => sampleAtBarEnds(candles, bars, sessionVwap(bars), lastBarSeconds));
  return candles.map((_, i) => precise[i] ?? coarse[i]);
}

export function intradayChart(timeframe: '4h' | '1h', hourly: Candle[], fiveMinute: Candle[], anchors: Anchor[]): ChartPart {
  const candles = timeframe === '1h' ? hourly : aggregateFourHour(hourly);
  const seconds = LAST_BAR_SECONDS[timeframe];
  const closes = closesOf(candles);
  const line = (values: Line) => onCandles(candles, values);
  const anchoredVwaps = anchors.map((anchor) => vwapFrom(hourly, anchor)).filter((vwap) => vwap !== null)
    .map((vwap) => (timeframe === '1h' ? vwap : {
      ...vwap, points: line(sampleAtBarEnds(candles, hourly, vwap.points.map((point) => point.v), seconds)),
    }));
  return {
    candles,
    lines: {
      ema21: line(ema(closes, 21)), ema9: line(ema(closes, 9)),
      volumeAvg50: line(sma(volumesOf(candles), 50)), cci20: line(cci(candles, 20)),
      vwapSession: line(sessionVwapOn(candles, hourly, fiveMinute, seconds)),
    },
    anchoredVwaps, pivots: [], trendLines: [], channel: null,
  };
}
