import type { Candle } from '@/src/technical/types';
import { volumeProfile } from './volumeProfile';

const bar = (l: number, h: number, v: number): Candle => ({ t: 0, o: l, h, l, c: h, v });
const volumes = (candles: Candle[], rows: number) => volumeProfile(candles, rows).map((row) => Math.round(row.volume * 100) / 100);

test('a candle spreads its volume over the prices it covered', () => {
  expect(volumes([bar(0, 40, 400), bar(10, 20, 50)], 4)).toEqual([100, 150, 100, 100]);
  expect(volumes([bar(0, 40, 0), bar(5, 15, 100)], 4)).toEqual([50, 50, 0, 0]);
});

test('no volume is lost, also at the top price and from a candle without a range', () => {
  const candles = [bar(1.1, 9.7, 333), bar(9.7, 9.7, 40), bar(2.3, 2.9, 71)];
  expect(volumeProfile(candles).reduce((sum, row) => sum + row.volume, 0)).toBeCloseTo(444, 6);
});

test('nothing to divide gives no rows', () => {
  expect(volumeProfile([])).toEqual([]);
  expect(volumeProfile([bar(5, 5, 10)])).toEqual([]);
});

test('the volume of rising candles is counted apart', () => {
  const falling = { ...bar(0, 20, 100), o: 20, c: 0 };
  expect(volumeProfile([bar(0, 10, 30), falling], 2).map((row) => [row.volume, row.up])).toEqual([[80, 30], [50, 0]]);
});
