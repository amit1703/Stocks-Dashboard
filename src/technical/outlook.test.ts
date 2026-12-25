import { samplePage } from '@/fixtures/technical/samplePage';
import { outlookOf } from './outlook';
import type { Readout } from './types';

const { readout } = samplePage('NVDA', '1d');
const outlook = (rest: Partial<Readout>) => outlookOf({ ...readout, ...rest });
const from = (ema9: number | null) => ({ ...readout.pctFrom, ema9 });
const year = (close: number, high: number, low: number): Partial<Readout> => ({
  close, high52w: { price: high, pctAway: (high / close - 1) * 100 }, low52w: { price: low, pctAway: (low / close - 1) * 100 },
});

test('the trend is the long one, and the medium one while there is no 200-day average', () => {
  expect(outlook({ trend: { short: 'down', medium: 'down', long: 'up' } }).trend).toBe('up');
  expect(outlook({ trend: { short: 'up', medium: 'down', long: null } }).trend).toBe('down');
});

test.each([
  ['above', 1, 'strong'], ['above', -1, 'weakening'], ['below', 1, 'recovering'], ['below', -1, 'weak'],
] as const)('EMA 9 %s EMA 21 and the price %d%% from EMA 9: %s', (state, ema9, momentum) => {
  expect(outlook({ emaCross: { state, barsSince: 3 }, pctFrom: from(ema9) }).momentum).toBe(momentum);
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
  expect(outlook({ emaCross: null, trend: { short: null, medium: null, long: null } })).toMatchObject({ momentum: null, trend: null });
});
