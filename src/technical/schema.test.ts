import { markSchema, opinionSchema, technicalPageDataSchema, technicalRowSchema } from './schema';
import { DEFAULT_SETTINGS, type TechnicalPageData } from './types';

const DAY = 24 * 60 * 60;
const T = Date.UTC(2026, 11, 23) / 1000;

const makePage = (): TechnicalPageData => ({
  ticker: 'TEST', name: 'Test Corp', currency: 'USD', timeframe: '1d',
  candles: [{ t: T, o: 10, h: 12, l: 9, c: 11, v: 1000 }, { t: T + DAY, o: 11, h: 13, l: 10, c: 12, v: 0 }],
  lines: {}, anchoredVwaps: [], levels: [], hiddenLevels: [], pivots: [], trendLines: [], channel: null,
  readout: {
    close: 12, changePct: null, pctFrom: { sma200d: null, sma200w: null, ema21: null, ema9: null },
    sma200dSlopePctPerMonth: null, emaCross: null, cci: null, relVolume: null,
    trend: { short: null, medium: null, long: null },
    high52w: { price: 13, pctAway: 8.3 }, low52w: { price: 9, pctAway: -25 },
    nearestSupport: null, nearestResistance: null, channelPosition: null, avwaps: [],
  },
  settings: DEFAULT_SETTINGS, asOf: { t: T + DAY, complete: true }, source: 'sample',
  fetchedAt: '2026-12-24T21:30:00.000Z', notices: [],
});

const accepts = (page: unknown) => technicalPageDataSchema.safeParse(page).success;

test('accepts a minimal page', () => {
  expect(technicalPageDataSchema.parse(makePage())).toEqual(makePage());
});

test('accepts some of the lines, with null where there is not enough data', () => {
  expect(accepts({ ...makePage(), lines: { ema9: [{ t: T, v: null }, { t: T + DAY, v: 11.5 }] } })).toBe(true);
});

const breakages: [string, (page: TechnicalPageData) => void][] = [
  ['a candle without a close', (p) => { delete (p.candles[0] as Partial<(typeof p.candles)[0]>).c; }],
  ['a price that is not a number', (p) => { p.candles[0].c = NaN; }],
  ['a timeframe finer than an hour', (p) => { Object.assign(p, { timeframe: '5m' }); }],
  ['an unknown line', (p) => { Object.assign(p.lines, { rsi: [] }); }],
  ['a line shorter than the candles', (p) => { p.lines.ema9 = [{ t: T, v: 1 }]; }],
  ['a line on other times than the candles', (p) => { p.lines.ema9 = [{ t: T, v: 1 }, { t: T, v: 1 }]; }],
  ['a missing distance from an average', (p) => { delete (p.readout.pctFrom as Partial<typeof p.readout.pctFrom>).ema9; }],
  ['a channel length that is not offered', (p) => { Object.assign(p, { settings: { pivotStrength: 5, channelBars: 100 } }); }],
];

test.each(breakages)('rejects %s', (_name, breakIt) => {
  const page = makePage();
  breakIt(page);
  expect(accepts(page)).toBe(false);
});

test('the opinion, mark and row schemas take only the listed values', () => {
  const opinion = { stance: 'bullish', summary: 'a', trend: 'b', momentum: 'c', volume: 'd', levels: 'e', watchFor: 'f',
    lang: 'he', model: 'm', asOfT: T, createdAt: '2026-12-24T21:30:00.000Z' };
  expect(opinionSchema.parse(opinion)).toEqual(opinion);
  expect(opinionSchema.safeParse({ ...opinion, stance: 'buy' }).success).toBe(false);
  const mark = { id: 1, ticker: 'NVDA', kind: 'level', value: 170.5 };
  expect(markSchema.parse(mark)).toEqual(mark);
  expect(markSchema.safeParse({ ...mark, kind: 'note' }).success).toBe(false);
  const row = { ticker: 'NVDA', name: 'NVIDIA Corp', close: null, changePct: null, pctFromSma200d: null,
    trendShort: null, trendLong: 'up', cci: null };
  expect(technicalRowSchema.parse(row)).toEqual(row);
  expect(technicalRowSchema.safeParse({ ...row, trendLong: 'flat' }).success).toBe(false);
});
