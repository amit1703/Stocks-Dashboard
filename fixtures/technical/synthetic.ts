import type { Candle } from '@/src/technical/types';

const DAY = 24 * 60 * 60;
const LAST_SESSION = Date.UTC(2026, 11, 24) / 1000;

const isWeekend = (t: number) => [0, 6].includes(new Date(t * 1000).getUTCDay());

/** The last `count` weekdays up to 2026-12-24, oldest first, each at 00:00 UTC. */
function weekdays(count: number): number[] {
  const days: number[] = [];
  for (let t = LAST_SESSION; days.length < count; t -= DAY) if (!isWeekend(t)) days.push(t);
  return days.reverse();
}

/** A small seeded generator of numbers from 0 to 1. */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let x = Math.imul(state ^ (state >>> 15), 1 | state);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seeded daily candles ending on 2026-12-24, weekdays only. Deterministic for a seed. */
export function syntheticDaily(bars = 2600, seed = 7): Candle[] {
  const rand = mulberry32(seed);
  let prev = 100;
  return weekdays(bars).map((t) => {
    const o = prev;
    const c = prev * (1 + 0.0004 + 0.02 * (rand() - 0.5));
    prev = c;
    return {
      t, o, c,
      h: Math.max(o, c) * (1 + 0.01 * rand()),
      l: Math.min(o, c) * (1 - 0.01 * rand()),
      v: Math.round(1e6 * (0.5 + rand())),
    };
  });
}

/** Candles with o = c = close, h = close + spread, l = close − spread, v = 1000, one weekday apart. */
export function fromCloses(closes: number[], spread = 0.5): Candle[] {
  const days = weekdays(closes.length);
  return closes.map((close, i) => ({ t: days[i], o: close, h: close + spread, l: close - spread, c: close, v: 1000 }));
}
