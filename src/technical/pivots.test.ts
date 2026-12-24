import { describe, expect, it } from 'vitest';
import { fromCloses, syntheticDaily } from '@/fixtures/technical/synthetic';
import type { Candle } from './types';
import { findPivots } from './pivots';

/** Candles with the given highs, and lows one below. */
const fromHighs = (highs: number[]): Candle[] =>
  fromCloses(highs).map((candle, i) => ({ ...candle, o: highs[i] - 0.5, h: highs[i], l: highs[i] - 1, c: highs[i] - 0.5 }));

const wave = fromHighs([1, 2, 5, 2, 1, 2, 3, 2, 1, 2, 6, 2, 1]);
const indexes = (candles: Candle[], strength: number, side: 'high' | 'low', lookback?: number) =>
  findPivots(candles, strength, lookback).filter((pivot) => pivot.side === side).map((pivot) => pivot.i);

describe('findPivots', () => {
  it('finds the turning points, oldest first', () => {
    expect(indexes(wave, 2, 'high')).toEqual([2, 6, 10]);
    expect(indexes(wave, 2, 'low')).toEqual([4, 8]);
    expect(findPivots(wave, 2).map((pivot) => pivot.i)).toEqual([2, 4, 6, 8, 10]);
  });

  it('gives each pivot its date and the extreme price of its bar', () => {
    const [high, low] = findPivots(wave, 2);
    expect(high).toEqual({ i: 2, t: wave[2].t, side: 'high', price: 5 });
    expect(low).toEqual({ i: 4, t: wave[4].t, side: 'low', price: 0 });
  });

  it('never takes one of the first or last bars', () => {
    expect(indexes(wave, 3, 'high')).toEqual([6]);
  });

  it('takes the first of two equal highs only', () => {
    expect(findPivots(fromHighs([1, 3, 3, 1]), 1).map((pivot) => pivot.i)).toEqual([1]);
  });

  it('finds nothing in too few bars or flat ones', () => {
    expect(findPivots(wave.slice(0, 4), 2)).toEqual([]);
    expect(findPivots([], 2)).toEqual([]);
    expect(findPivots(fromCloses(Array(30).fill(10)), 3)).toEqual([]);
  });

  it('keeps to the last bars when asked, with indexes still counted from the start', () => {
    expect(findPivots(wave, 2, 5).map((pivot) => pivot.i)).toEqual([8, 10]);
  });

  it('judges the first bars of the lookback by the bars before it', () => {
    const daily = syntheticDaily();
    expect(findPivots(daily, 5, 500)).toEqual(findPivots(daily, 5).filter((pivot) => pivot.i >= daily.length - 500));
  });
});
