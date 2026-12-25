import { z } from 'zod';
import type { InterestingCharts } from './interesting';
import { SETUP_GROUPS } from './setups';
import { CHANNEL_BARS, LINE_IDS, PIVOT_STRENGTHS, type Mark, type Opinion, type TechnicalPageData } from './types';

const nullableNumber = z.number().nullable();
const time = z.number().int();   // unix seconds
const timePrice = z.object({ t: time, price: z.number() });
const trendState = z.enum(['up', 'down', 'sideways']);

const candle = z.object({ t: time, o: z.number(), h: z.number(), l: z.number(), c: z.number(), v: z.number() });
const linePoint = z.object({ t: time, v: nullableNumber });
const pivot = z.object({ i: z.number().int(), t: time, side: z.enum(['high', 'low']), price: z.number() });

const anchoredVwap = z.object({
  id: z.string(), anchorT: time, points: z.array(linePoint), last: nullableNumber,
  markId: z.number().int(),
});

const level = z.object({
  id: z.string(), kind: z.enum(['support', 'resistance', 'atPrice']),
  price: z.number(), low: z.number(), high: z.number(),
  touches: z.array(pivot), score: z.number(), origin: z.enum(['auto', 'manual']), markId: z.number().int().optional(),
  weak: z.literal(true).optional(),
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
  avwaps: z.array(z.object({ anchorT: time, pctAway: z.number() })),
});

const direction = z.enum(['up', 'down']);
const sessions = z.number().int();
const keyLine = z.object({ price: z.number(), touches: z.array(timePrice), held: sessions, yearExtreme: z.boolean(), own: z.boolean() });
const setupEvent = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('break'), direction, line: keyLine, daysAgo: sessions, pctAway: z.number(), volume: nullableNumber }),
  z.object({ kind: z.literal('near'), side: z.enum(['above', 'below']), line: keyLine, pctAway: z.number(), recentPct: z.number() }),
  z.object({ kind: z.literal('average'), direction, price: z.number(), daysAgo: sessions, held: sessions }),
  z.object({ kind: z.literal('momentum'), risePct: z.number(), pctFromHigh: z.number() }),
  z.object({ kind: z.literal('volume'), ratio: z.number(), movePct: z.number() }),
]);
const setup = z.object({ group: z.enum(SETUP_GROUPS), events: z.array(setupEvent).min(1) });

export const technicalPageDataSchema: z.ZodType<TechnicalPageData> = z.object({
  ticker: z.string().min(1), name: z.string().min(1), currency: z.string().min(1),
  timeframe: z.enum(['1d', '4h', '1h']),
  candles: z.array(candle),
  lines: z.partialRecord(z.enum(LINE_IDS), z.array(linePoint)),
  anchoredVwaps: z.array(anchoredVwap),
  levels: z.array(level), hiddenLevels: z.array(level), pivots: z.array(pivot),
  trendLines: z.array(trendLine), channel: channel.nullable(),
  readout, setup: setup.nullable(),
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

export const interestingChartsSchema: z.ZodType<InterestingCharts> = z.object({
  stocks: z.array(setup.extend({
    ticker: z.string().min(1), name: z.string().min(1), close: z.number(), changePct: nullableNumber,
    closes: z.array(z.number()), guide: z.array(nullableNumber).nullable(), touches: z.array(z.object({ i: z.number().int(), price: z.number() })),
    oldPricesT: time.nullable(), own: z.boolean(), strong: z.boolean(),
  })),
  ownScanned: z.number().int(), scanned: z.number().int(), failed: z.array(z.string()), waiting: z.number().int(), strongChecked: z.number().int(), strongWaiting: z.boolean(), sources: z.array(z.enum(['yahoo', 'twelvedata', 'sample'])),
  asOf: z.object({ t: time, complete: z.boolean() }).nullable(),
});
