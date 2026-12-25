import { z } from 'zod';
import type { InterestingCharts } from './interesting';
import { SETUP_GROUPS } from './setups';
import { CHANNEL_BARS, LINE_IDS, PIVOT_STRENGTHS, type Mark, type Opinion, type TechnicalPageData } from './types';

const nullableNumber = z.number().nullable();
const time = z.number().int();   // unix seconds
const timePrice = z.object({ t: time, price: z.number() });
const trendState = z.enum(['up', 'down', 'sideways']);
const anchorKind = z.enum(['ytd', 'high52w', 'low52w', 'earnings', 'custom']);

const candle = z.object({ t: time, o: z.number(), h: z.number(), l: z.number(), c: z.number(), v: z.number() });
const linePoint = z.object({ t: time, v: nullableNumber });
const pivot = z.object({ i: z.number().int(), t: time, side: z.enum(['high', 'low']), price: z.number() });

const anchoredVwap = z.object({
  id: z.string(), kind: anchorKind, anchorT: time, points: z.array(linePoint), last: nullableNumber,
  markId: z.number().int().optional(),
});

const level = z.object({
  id: z.string(), kind: z.enum(['support', 'resistance', 'atPrice']),
  price: z.number(), low: z.number(), high: z.number(),
  touches: z.array(pivot), score: z.number(), origin: z.enum(['auto', 'manual']), markId: z.number().int().optional(),
});

const trendLine = z.object({
  kind: z.enum(['up', 'down']), from: timePrice, to: timePrice,
  valueNow: z.number(), touches: z.number().int(), slopePctPerMonth: z.number(),
});

const channelEnd = z.object({ t: time, mid: z.number() });
const channel = z.object({
  bars: z.number().int(), from: channelEnd, to: channelEnd,
  halfWidth: z.number(), slopePctPerMonth: z.number(), r2: z.number(), position: z.number(),
});

const pricePoint = z.object({ price: z.number(), pctAway: z.number() });
const nearestLevel = pricePoint.extend({ touches: z.number().int() }).nullable();

const readout = z.object({
  close: z.number(), changePct: nullableNumber,
  pctFrom: z.object({ sma200d: nullableNumber, sma200w: nullableNumber, ema21: nullableNumber, ema9: nullableNumber }),
  sma200dSlopePctPerMonth: nullableNumber,
  emaCross: z.object({ state: z.enum(['above', 'below']), barsSince: z.number().int() }).nullable(),
  cci: z.object({ value: z.number(), zone: z.enum(['overbought', 'oversold', 'neutral']) }).nullable(),
  relVolume: nullableNumber,
  trend: z.object({ short: trendState.nullable(), medium: trendState.nullable(), long: trendState.nullable() }),
  high52w: pricePoint, low52w: pricePoint,
  nearestSupport: nearestLevel, nearestResistance: nearestLevel,
  channelPosition: nullableNumber,
  avwaps: z.array(z.object({ kind: anchorKind, anchorT: time, pctAway: z.number() })),
});

export const technicalPageDataSchema: z.ZodType<TechnicalPageData> = z.object({
  ticker: z.string().min(1), name: z.string().min(1), currency: z.string().min(1),
  timeframe: z.enum(['1d', '4h', '1h']),
  candles: z.array(candle),
  lines: z.partialRecord(z.enum(LINE_IDS), z.array(linePoint)),
  anchoredVwaps: z.array(anchoredVwap),
  levels: z.array(level), pivots: z.array(pivot),
  trendLines: z.array(trendLine), channel: channel.nullable(),
  readout,
  settings: z.object({ pivotStrength: z.literal(PIVOT_STRENGTHS), channelBars: z.literal(CHANNEL_BARS) }),
  asOf: z.object({ t: time, complete: z.boolean() }),
  source: z.enum(['yahoo', 'twelvedata', 'sample']),
  fetchedAt: z.iso.datetime(),
  notices: z.array(z.object({ level: z.enum(['info', 'warn']), text: z.string() })),
}).superRefine((page, ctx) => {
  for (const id of LINE_IDS) {
    const points = page.lines[id];
    if (points && (points.length !== page.candles.length || points.some((p, i) => p.t !== page.candles[i].t))) {
      ctx.addIssue({ code: 'custom', path: ['lines', id], message: 'a line must have one point per candle, at the same time' });
    }
  }
});

export const opinionSchema: z.ZodType<Opinion> = z.object({
  stance: z.enum(['bullish', 'neutral', 'bearish']),
  summary: z.string(), trend: z.string(), momentum: z.string(), volume: z.string(), levels: z.string(), watchFor: z.string(),
  lang: z.enum(['en', 'he']), model: z.string(), asOfT: time, createdAt: z.iso.datetime(),
});

export const markSchema = z.object({
  id: z.number().int(), ticker: z.string().min(1), kind: z.enum(['anchor', 'level', 'hiddenLevel']), value: z.number(),
}) satisfies z.ZodType<Mark>;

const setupEvent = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('break'), of: z.enum(['level', 'sma200d', 'sma200w']), direction: z.enum(['up', 'down']), price: z.number(), daysAgo: z.number().int() }),
  z.object({ kind: z.literal('near'), of: z.enum(['level', 'sma200d']), side: z.enum(['below', 'above']), price: z.number(), pctAway: z.number(), inside: z.boolean() }),
  z.object({ kind: z.literal('volume'), ratio: z.number() }),
  z.object({ kind: z.literal('momentum'), cci: z.number() }),
]);

export const interestingChartsSchema: z.ZodType<InterestingCharts> = z.object({
  stocks: z.array(z.object({
    ticker: z.string().min(1), name: z.string().min(1), group: z.enum(SETUP_GROUPS), events: z.array(setupEvent).min(1),
    close: z.number(), changePct: nullableNumber, closes: z.array(z.number()), guide: z.array(nullableNumber).nullable(), oldPricesT: time.nullable(),
  })),
  scanned: z.number().int(), failed: z.array(z.string()), sources: z.array(z.enum(['yahoo', 'twelvedata', 'sample'])),
  asOf: z.object({ t: time, complete: z.boolean() }).nullable(),
});
