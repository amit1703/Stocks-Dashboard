import { earningsCandles } from './earnings';
import type { Candle } from './types';

const bar = (iso: string): Candle => ({ t: Date.parse(iso) / 1000, o: 1, h: 1, l: 1, c: 1, v: 1 });
const at = (iso: string) => Date.parse(iso) / 1000;
const DAILY = ['2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-23'].map((day) => bar(`${day}T00:00:00Z`));

test('results are marked on their day in New York, also when they came after the close', () => {
  // 21:20 UTC is 16:20 in New York, and 00:30 UTC is still the evening before.
  expect(earningsCandles([at('2026-11-18T21:20:00Z')], DAILY, '1d')).toEqual([at('2026-11-18')]);
  expect(earningsCandles([at('2026-11-19T00:30:00Z')], DAILY, '1d')).toEqual([at('2026-11-18')]);
});

test('results on a weekend are marked on the next session', () => {
  expect(earningsCandles([at('2026-11-21T15:00:00Z')], DAILY, '1d')).toEqual([at('2026-11-23')]);
});

test('results before the first candle, after the last one or in a long gap are left out, and one day is marked once', () => {
  expect(earningsCandles([at('2026-11-16T15:00:00Z'), at('2026-11-24T15:00:00Z')], DAILY, '1d')).toEqual([]);
  const gap = [bar('2026-10-01T00:00:00Z'), bar('2026-11-17T00:00:00Z')];
  expect(earningsCandles([at('2026-10-20T15:00:00Z')], gap, '1d')).toEqual([]);
  expect(earningsCandles([at('2026-11-18T12:00:00Z'), at('2026-11-18T21:00:00Z')], DAILY, '1d')).toHaveLength(1);
});

test('on finer candles results are marked on the bar that was open, or the nearest one of that day', () => {
  const hourly = ['14:30', '15:30', '20:30'].map((time) => bar(`2026-11-18T${time}:00Z`));
  expect(earningsCandles([at('2026-11-18T12:00:00Z')], hourly, '1h')).toEqual([hourly[0].t]);
  expect(earningsCandles([at('2026-11-18T16:00:00Z')], hourly, '1h')).toEqual([hourly[1].t]);
  expect(earningsCandles([at('2026-11-18T21:20:00Z')], hourly, '1h')).toEqual([hourly[2].t]);
  expect(earningsCandles([], [], '1h')).toEqual([]);
});
