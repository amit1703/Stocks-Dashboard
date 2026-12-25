import { slopePctPerMonth } from './indicators';
import type { Setup } from './setups';
import { longTrend, mediumTrend, shortTrend } from './trend';
import type { AnchoredVwap, Candle, Channel, Level, Pivot, Readout } from './types';

const YEAR_BARS = 252;
const CCI_LIMIT = 100;

type Line = (number | null)[];
/** The daily lines, each with one value per candle of the whole history. */
export type DailyLines = Record<'sma200d' | 'sma200w' | 'ema21' | 'ema9' | 'volumeAvg50' | 'cci20', Line>;

const pct = (value: number, base: number) => (value / base - 1) * 100;

function crossOf(ema9: Line, ema21: Line): Readout['emaCross'] {
  const isAbove = (i: number) => {
    const [fast, slow] = [ema9[i] ?? null, ema21[i] ?? null];
    return fast === null || slow === null ? null : fast >= slow;
  };
  const last = ema21.length - 1;
  const now = isAbove(last);
  if (now === null) return null;
  let barsSince = 0;
  while (isAbove(last - barsSince - 1) === now) barsSince += 1;
  return { state: now ? 'above' : 'below', barsSince };
}

function cciOf(value: number | null): Readout['cci'] {
  if (value === null) return null;
  return { value, zone: value > CCI_LIMIT ? 'overbought' : value < -CCI_LIMIT ? 'oversold' : 'neutral' };
}

/**
 * The state of the chart in figures. While the last bar is not complete, volume and CCI are read from the bar before it,
 * because half a day of trading would look like a quiet day.
 */
export function buildReadout(
  daily: Candle[], lines: DailyLines, levels: Level[], channel: Channel | null, avwaps: AnchoredVwap[], pivots: Pivot[], complete: boolean,
): Readout {
  const last = daily.length - 1;
  const finished = complete ? last : last - 1;
  const { c: close } = daily[last];
  const year = daily.slice(-YEAR_BARS);
  const away = (price: number) => ({ price, pctAway: pct(price, close) });
  const pctFrom = (line: Line) => (line[last] === null ? null : pct(close, line[last]));
  const nearest = (kind: Level['kind']) => {
    const level = levels.filter((l) => l.kind === kind && !l.weak)
      .sort((a, b) => Math.abs(a.price - close) - Math.abs(b.price - close)).at(0);
    return level ? { ...away(level.price), touches: level.touches.length } : null;
  };
  const averageVolume = lines.volumeAvg50[finished] ?? null;
  const slope = slopePctPerMonth(lines.sma200d, last);

  return {
    close,
    changePct: last > 0 ? pct(close, daily[last - 1].c) : null,
    pctFrom: {
      sma200d: pctFrom(lines.sma200d), sma200w: pctFrom(lines.sma200w), ema21: pctFrom(lines.ema21), ema9: pctFrom(lines.ema9),
    },
    sma200dSlopePctPerMonth: slope,
    emaCross: crossOf(lines.ema9, lines.ema21),
    cci: cciOf(lines.cci20[finished] ?? null),
    relVolume: averageVolume ? daily[finished].v / averageVolume : null,
    trend: {
      short: shortTrend(close, lines.ema9[last], lines.ema21[last]),
      medium: mediumTrend(pivots),
      long: longTrend(close, lines.sma200d[last], slope),
    },
    high52w: away(Math.max(...year.map((bar) => bar.h))),
    low52w: away(Math.min(...year.map((bar) => bar.l))),
    nearestSupport: nearest('support'),
    nearestResistance: nearest('resistance'),
    channelPosition: channel?.position ?? null,
    avwaps: avwaps.flatMap(({ anchorT, last: vwap }) => (vwap === null ? [] : [{ anchorT, pctAway: pct(close, vwap) }])),
  };
}

/** The readout beside a setup: a price that the setup calls the next support or resistance is the nearest one here too. */
export function withSetup(readout: Readout, setup: Pick<Setup, 'events'> | null): Readout {
  const next = (side: 'above' | 'below') => {
    const event = setup?.events.find((one) => one.kind === 'near' && one.side === side);
    return event?.kind === 'near' ? { price: event.line.price, pctAway: event.pctAway, touches: event.line.touches.length } : null;
  };
  return { ...readout, nearestResistance: next('above') ?? readout.nearestResistance, nearestSupport: next('below') ?? readout.nearestSupport };
}
