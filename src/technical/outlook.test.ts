import { samplePage } from '@/fixtures/technical/samplePage';
import { clearShapeOf, outlookOf } from './outlook';
import type { Channel, Readout, TrendLine } from './types';

const page = samplePage('NVDA', '1d');
const { readout } = page;
const outlook = (rest: Partial<Readout>) => outlookOf({ ...readout, ...rest });
const from = (ema9: number | null) => ({ ...readout.pctFrom, ema9 });
const year = (close: number, high: number, low: number): Partial<Readout> => ({
  close, high52w: { price: high, pctAway: (high / close - 1) * 100 }, low52w: { price: low, pctAway: (low / close - 1) * 100 },
});

test('the trend is the long one, and the medium one while there is no 200-day average', () => {
  expect(outlook({ trend: { short: 'down', medium: 'down', long: 'up' } }).trend).toEqual({ state: 'up', horizon: 'long' });
  expect(outlook({ trend: { short: 'up', medium: 'down', long: null } }).trend).toEqual({ state: 'down', horizon: 'medium' });
});

test.each([
  ['above', 1, 'strong'], ['above', -1, 'weakening'], ['below', 1, 'recovering'], ['below', -1, 'weak'],
] as const)('EMA 9 %s EMA 21 and the price %d%% from EMA 9: %s', (state, ema9, shortTerm) => {
  expect(outlook({ emaCross: { state, barsSince: 3 }, pctFrom: from(ema9) }).shortTerm).toBe(shortTerm);
});

test('volume against its average', () => {
  expect([1.3, 1, 0.7, null].map((relVolume) => outlook({ relVolume }).volume)).toEqual(['high', 'normal', 'low', null]);
});

test('the place in the range of the year', () => {
  const places = [97, 85, 60, 50.5, 30, 20.5].map((close) => outlook(year(close, 100, 20)).place);
  expect(places).toEqual(['nearHigh', 'upper', 'middle', 'middle', 'lower', 'nearLow']);
  expect(outlook(year(99, 100, 97)).place).toBe('nearHigh');
  expect(outlook(year(97.5, 100, 97)).place).toBe('nearLow');
});

test('without enough history the words are missing', () => {
  expect(outlook({ emaCross: null, trend: { short: null, medium: null, long: null } })).toMatchObject({ shortTerm: null, trend: null });
});

describe('a clear line or channel', () => {
  const { close } = readout;
  const [start, end] = [page.candles.at(-90)!.t, page.candles.at(-1)!.t];
  const line: TrendLine = { kind: 'up', touches: 4, valueNow: close * 0.95, slopePctPerMonth: 2, from: { t: start, price: 1 }, to: { t: end, price: close * 0.95 } };
  const channel: Channel = { bars: 90, from: { t: start, mid: 1 }, to: { t: end, mid: close }, halfWidth: close * 0.08, slopePctPerMonth: 4, r2: 0.85, position: 0.5 };
  const shape = (trendLines: TrendLine[], one: Channel | null) => clearShapeOf({ ...page, trendLines, channel: one });

  test('the line comes before the channel, and the one with more touches before the other', () => {
    expect(shape([line, { ...line, kind: 'down', touches: 5 }], channel)).toMatchObject({ kind: 'trendLine', line: { kind: 'down' } });
    expect(shape([], channel)).toEqual({ kind: 'channel', channel });
  });

  test.each<Partial<TrendLine>>([
    { touches: 3 }, { valueNow: close * 0.9 }, { slopePctPerMonth: 0.5 }, { from: { t: page.candles.at(-40)!.t, price: 1 } },
  ])('a line with %j is not clear', (rest) => expect(shape([{ ...line, ...rest }], null)).toBeNull());

  test.each<Partial<Channel>>([
    { r2: 0.75 }, { halfWidth: close * 0.2 }, { slopePctPerMonth: -1 }, { position: 1.1 },
  ])('a channel with %j is not clear', (rest) => expect(shape([], { ...channel, ...rest })).toBeNull());
});
