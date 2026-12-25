import { describe, expect, it } from 'vitest';
import { syntheticDaily } from '@/fixtures/technical/synthetic';
import type { Pivot } from './types';
import { findLevels, hideLevels, manualLevel } from './levels';
import { findPivots } from './pivots';

const pivot = (i: number, price: number, side: Pivot['side'] = 'low'): Pivot => ({ i, t: i * 86400, side, price });
const ctx = { lastClose: 105, atr: 2, lastIndex: 499, year: { high: 130, low: 80 } };   // the tolerance is 1
const lows = [pivot(100, 100.0), pivot(300, 100.4), pivot(480, 99.8)];
const mixed = [...lows, pivot(200, 110, 'high'), pivot(150, 120.2, 'high'), pivot(350, 119.9, 'high')];

describe('findLevels', () => {
  it('joins pivots at about the same price, and drops a price touched once', () => {
    const levels = findLevels(mixed, ctx);
    expect(levels.map((level) => level.kind)).toEqual(['resistance', 'support']);
    const [resistance, support] = levels;
    expect(resistance.price).toBeCloseTo(120.05, 6);
    expect(resistance.touches).toHaveLength(2);
    expect(support.price).toBeCloseTo(100.0667, 4);
    expect(support).toMatchObject({ id: 'auto-100.07', low: 99.8, high: 100.4, origin: 'auto' });
    expect(support.touches.map((touch) => touch.i)).toEqual([100, 300, 480]);
  });

  it('counts a touch a year old as half', () => {
    const support = findLevels(mixed, ctx)[1];
    expect(support.score).toBeCloseTo(0.5 ** (399 / 250) + 0.5 ** (199 / 250) + 0.5 ** (19 / 250), 6);
  });

  it('starts a new group when a pivot is too far from the average', () => {
    const levels = findLevels([100, 100.9, 101.8, 102.7].map((price, i) => pivot(i, price)), ctx);
    expect(levels.map((level) => [level.low, level.high])).toEqual([[101.8, 102.7], [100, 100.9]]);
  });

  it('keeps a group narrower than twice the tolerance', () => {
    // Each price is within 1 of the running average, but the last would make the group 2 wide.
    const levels = findLevels([100, 100.9, 101.4, 101.7, 102, 102].map((price, i) => pivot(i, price)), ctx);
    expect(levels.map((level) => [level.low, level.high])).toEqual([[102, 102], [100, 101.7]]);
  });

  describe('far from the price', () => {
    // As Palo Alto Networks in December 2026: it turned at 308 for months, and then rose by 60%.
    const floor = [pivot(330, 303, 'high'), pivot(355, 315), pivot(370, 399, 'high'), pivot(380, 308.5), pivot(400, 301.3)];
    const after = { lastClose: 501, atr: 22, lastIndex: 499, year: { high: 507, low: 140 } };

    it('keeps a price where the stock turned for months of the last year', () => {
      const [level] = findLevels(floor, after);
      expect(level).toMatchObject({ kind: 'support', low: 301.3, high: 315 });
      expect(level.weak).toBeUndefined();
    });

    it('drops it when it is weak', () => {
      const old = floor.map((one) => ({ ...one, i: one.i - 250 }));
      expect(findLevels(old, after)).toEqual([]);
    });
  });

  it('counts the high and the low of the year with one touch', () => {
    const levels = findLevels([pivot(300, 80), pivot(400, 130, 'high'), pivot(420, 90)], ctx);
    expect(levels.map(({ kind, price, weak }) => [kind, price, weak])).toEqual([['resistance', 130, undefined], ['support', 80, undefined]]);
  });

  it('marks a level as weak when it is old, or when the price did not go away between its touches', () => {
    const weakAt = (...pivots: Pivot[]) => findLevels(pivots, ctx).find((level) => level.price === 100)?.weak;
    const [first, second] = [pivot(400, 100), pivot(450, 100)];
    expect(weakAt(first, pivot(420, 104, 'high'), second)).toBeUndefined();
    expect(weakAt(first, pivot(420, 103.9, 'high'), second)).toBe(true);
    expect(weakAt(pivot(436, 100), pivot(440, 110, 'high'), second)).toBe(true);
    expect(weakAt(pivot(247, 100), pivot(420, 110, 'high'), second)).toBe(true);   // only one touch in the last year
  });

  it('drops a level more than 25% away', () => {
    expect(findLevels([pivot(1, 60), pivot(20, 60)], ctx)).toEqual([]);
    expect(findLevels([pivot(1, 60), pivot(20, 60)], { ...ctx, maxDistancePct: 50 })).toHaveLength(1);
  });

  it('keeps the four strongest on a side, sorted by price', () => {
    const six = [84, 87, 90, 93, 96, 99].flatMap((price, n) => {
      const age = [10, 400, 20, 30, 450, 40][n];
      return [pivot(499 - age, price), pivot(499 - age, price)];
    });
    expect(findLevels(six, ctx).map((level) => level.price)).toEqual([99, 93, 90, 84]);
    expect(findLevels(six, { ...ctx, maxPerSide: 1 }).map((level) => level.price)).toEqual([84]);
  });

  it('lists a zone around the last close as at price, on top of the four', () => {
    const supports = [90, 93, 96, 99].flatMap((price) => [pivot(400, price), pivot(410, price)]);
    const levels = findLevels([...supports, pivot(300, 104.8), pivot(320, 105.3, 'high')], ctx);
    expect(levels).toHaveLength(5);
    expect(levels[0]).toMatchObject({ kind: 'atPrice', low: 104.8, high: 105.3 });
  });

  it('uses 0.5% of the price as the smallest tolerance', () => {
    const quiet = { ...ctx, atr: 0.1 };
    expect(findLevels([pivot(1, 100), pivot(20, 100.5)], quiet)).toHaveLength(1);
    expect(findLevels([pivot(1, 100), pivot(20, 100.55)], quiet)).toEqual([]);
  });

  it('finds nothing without pivots', () => {
    expect(findLevels([], ctx)).toEqual([]);
  });

  it('gives sound levels on a long history', () => {
    const daily = syntheticDaily();
    const last = daily[daily.length - 1];
    const year = { high: Math.max(...daily.slice(-252).map((bar) => bar.h)), low: Math.min(...daily.slice(-252).map((bar) => bar.l)) };
    const levels = findLevels(findPivots(daily, 5, 500), { lastClose: last.c, atr: last.c * 0.02, lastIndex: daily.length - 1, year });
    expect(levels.length).toBeGreaterThan(0);
    expect(levels.length).toBeLessThanOrEqual(15);
    for (const level of levels) {
      const isExtreme = level.touches.some(({ price }) => price === year.high || price === year.low);
      expect(level.touches.length).toBeGreaterThanOrEqual(isExtreme ? 1 : 2);
      expect(level.low).toBeLessThanOrEqual(level.price);
      expect(level.high).toBeGreaterThanOrEqual(level.price);
    }
  });
});

describe('manualLevel', () => {
  it('is a single price without touches', () => {
    expect(manualLevel(100.2, 105, 7)).toEqual({
      id: 'manual-7', kind: 'support', price: 100.2, low: 100.2, high: 100.2, touches: [], score: 0, origin: 'manual', markId: 7,
    });
    expect(manualLevel(110, 105, 8).kind).toBe('resistance');
    expect(manualLevel(105, 105, 9).kind).toBe('atPrice');
  });
});

describe('hideLevels', () => {
  it('drops the automatic level around a hidden price and keeps the owner’s', () => {
    const own = manualLevel(100.2, 105, 7);
    const left = hideLevels([...findLevels(mixed, ctx), own], [100.2]).shown;
    expect(left.map((level) => level.id)).toEqual([expect.stringMatching(/^auto-120/), 'manual-7']);
  });

  it('can hide a level by its own price when every touch is at one price', () => {
    // The plain average of three times 0.1 is slightly above 0.1.
    const levels = findLevels([1, 2, 3].map((i) => pivot(i, 0.1)), { lastClose: 0.105, atr: 0.002, lastIndex: 499, year: { high: 0.2, low: 0.05 } });
    expect(levels).toHaveLength(1);
    expect(hideLevels(levels, [levels[0].price])).toEqual({ shown: [], hidden: levels });
  });
});
