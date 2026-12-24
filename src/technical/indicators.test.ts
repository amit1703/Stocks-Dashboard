import { describe, expect, it } from 'vitest';
import { fromCloses, syntheticDaily } from '@/fixtures/technical/synthetic';
import type { Candle } from './types';
import { anchoredVwap, atr, cci, ema, sampleAtBarEnds, sessionVwap, slopePctPerMonth, sma, weeklyOnDaily } from './indicators';

const DAY = 24 * 60 * 60;
const utc = (month: number, day: number, hour = 0, minute = 0) => Date.UTC(2026, month - 1, day, hour, minute) / 1000;
const bar = (t: number, price = 10, v = 100): Candle => ({ t, o: price, h: price + 1, l: price - 1, c: price, v });

const candles: Candle[] = [
  [10, 11, 9, 10, 100], [10, 12, 10, 11, 200], [11, 13, 11, 12, 100], [12, 13, 10, 11, 300],
  [11, 12, 9, 10, 100], [10, 11, 8, 9, 200], [9, 10, 8, 10, 100], [10, 12, 10, 12, 400],
  [12, 14, 12, 13, 100], [13, 15, 12, 14, 200], [14, 14, 11, 12, 300], [12, 13, 11, 13, 100],
].map(([o, h, l, c, v], i) => ({ t: utc(12, 1) + i * DAY, o, h, l, c, v }));
const closes = candles.map((candle) => candle.c);

function expectLine(actual: (number | null)[], expected: (number | null)[]) {
  expect(actual).toHaveLength(expected.length);
  expected.forEach((value, i) => {
    if (value === null) expect(actual[i], `index ${i}`).toBeNull();
    else expect(actual[i], `index ${i}`).toBeCloseTo(value, 3);
  });
}
const nulls = (count: number): null[] => Array(count).fill(null);

describe('sma', () => {
  it('averages the last n values', () => {
    expectLine(sma(closes, 3), [null, null, 11, 11.3333, 11, 10, 9.6667, 10.3333, 11.6667, 13, 13, 13]);
  });
  it('is all null when there are fewer than n values', () => {
    expect(sma([1, 2], 3)).toEqual([null, null]);
  });
});

describe('ema', () => {
  it('starts from the average of the first n values', () => {
    expectLine(ema(closes, 3), [null, null, 11, 11, 10.5, 9.75, 9.875, 10.9375, 11.9688, 12.9844, 12.4922, 12.7461]);
  });
  it('is all null when there are fewer than n values', () => {
    expect(ema([1, 2], 3)).toEqual([null, null]);
  });
});

describe('cci', () => {
  it('compares the typical price with its average', () => {
    expectLine(cci(candles, 5), [...nulls(4), -65.2174, -126.4368, -78.7037, 83.3333, 129.6296, 97.2222, 20.8333, -20.8333]);
  });
  it('is null when the price does not move', () => {
    expect(cci(fromCloses(Array(5).fill(10)), 5)).toEqual(nulls(5));
  });
  it('is null for a flat price that floating point cannot average exactly', () => {
    expect(cci(fromCloses(Array(30).fill(10.1), 0), 20)).toEqual(nulls(30));
  });
});

describe('atr', () => {
  it("follows Wilder's average of the true range", () => {
    expectLine(atr(candles, 3), [null, null, 2, 2.3333, 2.5556, 2.7037, 2.4691, 2.3128, 2.2085, 2.4723, 2.6482, 2.4321]);
  });
  it('counts a gap from the previous close', () => {
    expectLine(atr([bar(utc(12, 1), 10), bar(utc(12, 2), 20)], 1), [2, 11]);
  });
  it('is all null when there are fewer than n candles', () => {
    expect(atr(candles.slice(0, 2), 3)).toEqual([null, null]);
  });
});

describe('anchoredVwap', () => {
  it('runs from the anchor on, weighted by volume', () => {
    expectLine(anchoredVwap(candles, 8), [...nulls(8), 13, 13.4444, 12.8889, 12.8095]);
  });
  it('is null while no volume has traded', () => {
    expect(anchoredVwap(candles.map((candle) => ({ ...candle, v: 0 })), 0)).toEqual(nulls(12));
    expectLine(anchoredVwap([bar(utc(12, 1), 10, 0), bar(utc(12, 2), 20)], 0), [null, 20]);
  });
  it('is all null when the anchor is not one of the candles', () => {
    expect(anchoredVwap(candles, -1)).toEqual(nulls(12));
  });
});

describe('sessionVwap', () => {
  it('restarts in each session', () => {
    const bars = [bar(utc(12, 23, 14, 30), 10, 100), bar(utc(12, 23, 15, 30), 20, 300),
      bar(utc(12, 24, 14, 30), 30, 100), bar(utc(12, 24, 15, 30), 40, 100)];
    expectLine(sessionVwap(bars), [10, 17.5, 30, 35]);
  });
  it('uses the New York date, not the UTC one', () => {
    // 19:30 and 20:30 New York on December 23.
    expectLine(sessionVwap([bar(utc(12, 24, 0, 30), 10), bar(utc(12, 24, 1, 30), 20)]), [10, 15]);
    expectLine(sessionVwap([bar(utc(12, 24, 4, 30), 10), bar(utc(12, 24, 5, 30), 20)]), [10, 20]);
  });
  it('is null while no volume has traded in the session', () => {
    expectLine(sessionVwap([bar(utc(12, 23, 14, 30), 10), bar(utc(12, 24, 14, 30), 20, 0), bar(utc(12, 24, 15, 30), 30)]),
      [10, null, 30]);
  });
});

describe('sampleAtBarEnds', () => {
  const HOUR = 60 * 60;
  const fine = Array.from({ length: 24 }, (_, i) => bar(utc(12, 24, 14, 30) + i * 300));   // 14:30 to 16:25 UTC
  const values = fine.map((_, i) => i);

  it('reads the last fine bar that starts before the coarse one ends', () => {
    const coarse = [bar(utc(12, 24, 14, 30)), bar(utc(12, 24, 15, 30))];
    expect(sampleAtBarEnds(coarse, fine, values, HOUR)).toEqual([11, 23]);   // 15:25 and 16:25
  });
  it('ends the last coarse bar after lastBarSeconds', () => {
    expect(sampleAtBarEnds([bar(utc(12, 24, 14, 30))], fine, values, HOUR)).toEqual([11]);
  });
  it('is null for a coarse bar older than every fine bar', () => {
    const coarse = [bar(utc(12, 23, 20, 30)), bar(utc(12, 24, 14, 30))];
    expect(sampleAtBarEnds(coarse, fine, values, HOUR)).toEqual([null, 11]);
  });
  it('never reads a value from another session', () => {
    const coarse = [bar(utc(12, 24, 15, 30)), bar(utc(12, 28, 14, 30))];
    expect(sampleAtBarEnds(coarse, fine, values, HOUR)).toEqual([23, null]);
  });
  it('is null when there are no fine bars', () => {
    expect(sampleAtBarEnds([bar(utc(12, 24, 14, 30))], [], [], HOUR)).toEqual([null]);
  });
});

describe('weeklyOnDaily', () => {
  const day = (d: number) => bar(utc(12, d));

  it('gives each day the value of the week before its own', () => {
    const daily = [7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 21, 22, 23, 24].map(day);
    const line = weeklyOnDaily(daily, [day(7), day(14), day(21)], [1, 2, 3]);
    expect(line).toEqual([...nulls(5), ...Array(5).fill(1), ...Array(4).fill(2)]);
  });
  it('handles a week that starts on Tuesday', () => {
    const daily = [11, 15, 16, 21].map(day);
    expect(weeklyOnDaily(daily, [day(11), day(15), day(21)], [1, 2, 3])).toEqual([null, 1, 1, 2]);
  });
  it('keeps a week without a value null', () => {
    expect(weeklyOnDaily([day(7), day(14), day(21)], [day(7), day(14), day(21)], [null, 2, 3])).toEqual([null, null, 2]);
  });
});

describe('slopePctPerMonth', () => {
  const line = Array.from({ length: 22 }, (_, i) => 100 + i);

  it('is the change over 21 bars, in percent', () => {
    expect(slopePctPerMonth(line, 21)).toBeCloseTo(21, 6);
  });
  it('is null when either end is missing', () => {
    expect(slopePctPerMonth([null, ...line.slice(1)], 21)).toBeNull();
    expect(slopePctPerMonth([...line.slice(0, 21), null], 21)).toBeNull();
    expect(slopePctPerMonth(line, 20)).toBeNull();
  });
});

it('gives one value per candle, never NaN, on a long history', () => {
  const daily = syntheticDaily();
  const prices = daily.map((candle) => candle.c);
  for (const line of [sma(prices, 200), ema(prices, 21), cci(daily, 20), atr(daily, 14), anchoredVwap(daily, 1000)]) {
    expect(line).toHaveLength(daily.length);
    expect(line.every((value) => value === null || Number.isFinite(value))).toBe(true);
    expect(line.at(-1)).not.toBeNull();
  }
});
