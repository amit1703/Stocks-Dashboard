import type { Candle } from '@/src/technical/types';

export const PROFILE_ROWS = 160;

/** up: the part of the volume that comes from candles which closed at or above their open. */
export interface ProfileRow { low: number; high: number; volume: number; up: number; }

/**
 * How much was traded at each price: equal rows from the lowest low to the highest high. The volume of a candle is
 * spread evenly between its low and its high, because a candle does not say how it was divided.
 */
export function volumeProfile(candles: Candle[], rows = PROFILE_ROWS): ProfileRow[] {
  if (candles.length === 0) return [];
  const bottom = Math.min(...candles.map((c) => c.l));
  const height = (Math.max(...candles.map((c) => c.h)) - bottom) / rows;
  if (height <= 0) return [];
  const profile = Array.from({ length: rows }, (_, i) => ({ low: bottom + i * height, high: bottom + (i + 1) * height, volume: 0, up: 0 }));
  const rowAt = (price: number) => Math.min(rows - 1, Math.max(0, Math.floor((price - bottom) / height)));
  for (const { o, c, l, h, v } of candles) {
    const add = (row: ProfileRow, volume: number) => {
      row.volume += volume;
      if (c >= o) row.up += volume;
    };
    const [first, last] = [rowAt(l), rowAt(h)];
    if (h <= l) {
      add(profile[first], v);
      continue;
    }
    for (let i = first; i <= last; i++) {
      const shared = Math.min(h, profile[i].high) - Math.max(l, profile[i].low);
      add(profile[i], v * Math.max(0, shared) / (h - l));
    }
  }
  return profile;
}
