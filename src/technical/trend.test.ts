import { describe, expect, it } from 'vitest';
import type { Pivot } from './types';
import { longTrend, mediumTrend, shortTrend } from './trend';

/** Highs and lows in turn, oldest first. */
const swings = (highs: number[], lows: number[]): Pivot[] => [
  ...highs.map((price, n): Pivot => ({ i: n * 20, t: n * 20, side: 'high', price })),
  ...lows.map((price, n): Pivot => ({ i: n * 20 + 10, t: n * 20 + 10, side: 'low', price })),
].sort((a, b) => a.i - b.i);

describe('shortTrend', () => {
  it('compares the close with the two averages', () => {
    expect(shortTrend(10, 9, 8)).toBe('up');
    expect(shortTrend(7, 8, 9)).toBe('down');
    expect(shortTrend(8.5, 9, 8)).toBe('sideways');
    expect(shortTrend(10, null, 8)).toBeNull();
    expect(shortTrend(10, 9, null)).toBeNull();
  });
});

describe('mediumTrend', () => {
  it('follows the last two highs and lows', () => {
    expect(mediumTrend(swings([10, 12], [5, 6]))).toBe('up');
    expect(mediumTrend(swings([12, 10], [6, 5]))).toBe('down');
    expect(mediumTrend(swings([10, 12], [6, 5]))).toBe('sideways');
    expect(mediumTrend(swings([10, 10], [5, 6]))).toBe('sideways');
    expect(mediumTrend(swings([20, 10, 12], [9, 5, 6]))).toBe('up');
  });

  it('is unknown with fewer than two of either', () => {
    expect(mediumTrend([])).toBeNull();
    expect(mediumTrend(swings([10, 12], [5]))).toBeNull();
    expect(mediumTrend(swings([10], [5, 6]))).toBeNull();
  });
});

describe('longTrend', () => {
  it('needs the close and the slope of the average to agree', () => {
    expect(longTrend(10, 9, 1)).toBe('up');
    expect(longTrend(8, 9, -1)).toBe('down');
    expect(longTrend(10, 9, -1)).toBe('sideways');
    expect(longTrend(10, 9, 0)).toBe('sideways');
    expect(longTrend(10, null, 1)).toBeNull();
    expect(longTrend(10, 9, null)).toBeNull();
  });
});
