import { describe, expect, it } from 'vitest';
import { fromCloses, syntheticDaily } from '@/fixtures/technical/synthetic';
import type { Pivot } from './types';
import { findPivots } from './pivots';
import { findTrendLines } from './trendlines';

const ATR = 2;
const rising = Array.from({ length: 60 }, (_, i) => 102 + (24 * i) / 59);   // 102 to 126
const candles = fromCloses(rising);
const pivots = (side: Pivot['side'], ...points: [number, number][]): Pivot[] =>
  points.map(([i, price]) => ({ i, t: candles[i].t, side, price }));
const lows = pivots('low', [10, 100], [30, 110], [50, 120]);

describe('findTrendLines', () => {
  it('joins rising lows into an uptrend line that ends on the last bar', () => {
    const lines = findTrendLines(candles, lows, ATR);
    expect(lines).toHaveLength(1);
    const [line] = lines;
    expect(line).toMatchObject({ kind: 'up', touches: 3, from: { t: candles[10].t, price: 100 } });
    expect(line.valueNow).toBeCloseTo(124.5, 6);
    expect(line.to).toEqual({ t: candles[59].t, price: line.valueNow });
    expect(line.slopePctPerMonth).toBeCloseTo((0.5 * 21 / 126) * 100, 6);
  });

  it('drops a line that a close has broken', () => {
    const closes = rising.map((close, i) => (i === 20 ? 100 : close));   // the first line is at 105 there
    const lines = findTrendLines(fromCloses(closes), lows, ATR);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ from: { price: 110 }, touches: 2 });
  });

  it('allows a close past the line by up to half the average true range', () => {
    const at20 = (close: number) => fromCloses(rising.map((c, i) => (i === 20 ? close : c)));
    expect(findTrendLines(at20(104.01), lows, ATR)[0].from.price).toBe(100);
    expect(findTrendLines(at20(103.99), lows, ATR)[0].from.price).toBe(110);
  });

  it('draws no uptrend through falling lows', () => {
    expect(findTrendLines(candles, pivots('low', [10, 101], [30, 100], [50, 99]), ATR)).toEqual([]);
  });

  it('wants the two pivots at least 10 bars apart', () => {
    expect(findTrendLines(candles, pivots('low', [10, 100], [15, 102.5]), ATR)).toEqual([]);
    expect(findTrendLines(candles, pivots('low', [10, 100], [20, 104]), ATR)).toHaveLength(1);
  });

  it('drops a line that ends far from the price', () => {
    expect(findTrendLines(candles, pivots('low', [10, 80], [30, 83]), ATR)).toEqual([]);   // 87 today, 31% under
  });

  it('mirrors all of it for falling highs', () => {
    const mirrored = fromCloses(rising.map((close) => 250 - close));
    const lines = findTrendLines(mirrored, lows.map((pivot) => ({ ...pivot, side: 'high', price: 250 - pivot.price })), ATR);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ kind: 'down', touches: 3, from: { price: 150 } });
    expect(lines[0].valueNow).toBeCloseTo(125.5, 6);
    expect(lines[0].slopePctPerMonth).toBeCloseTo((-0.5 * 21 / 124) * 100, 6);
  });

  it('prefers the longer line when touches are equal', () => {
    const lines = findTrendLines(candles, pivots('low', [10, 100], [30, 108], [50, 119]), ATR);
    expect(lines[0]).toMatchObject({ from: { price: 100 }, touches: 2 });
    expect(lines[0].valueNow).toBeCloseTo(100 + 49 * (19 / 40), 6);   // through the pivot at bar 50, not bar 30
  });

  it('ignores pivots older than 250 bars', () => {
    const long = fromCloses(Array.from({ length: 300 }, (_, i) => 100 + i * 0.1));
    const old = (i: number, price: number): Pivot => ({ i, t: long[i].t, side: 'low', price });
    expect(findTrendLines(long, [old(49, 104), old(80, 107)], ATR)).toEqual([]);
    expect(findTrendLines(long, [old(50, 104), old(80, 107)], ATR)).toHaveLength(1);
  });

  it('finds nothing without pivots or candles', () => {
    expect(findTrendLines(candles, [], ATR)).toEqual([]);
    expect(findTrendLines([], [], ATR)).toEqual([]);
  });

  it('draws at most one line of each kind on a long history', () => {
    const daily = syntheticDaily();
    const lines = findTrendLines(daily, findPivots(daily, 5, 500), daily[daily.length - 1].c * 0.02);
    expect(lines.filter((line) => line.kind === 'up').length).toBeLessThanOrEqual(1);
    expect(lines.filter((line) => line.kind === 'down').length).toBeLessThanOrEqual(1);
    for (const line of lines) expect(line.touches).toBeGreaterThanOrEqual(2);
  });
});
