import type { StoredCandles } from '@/src/store/candles';
import { syntheticDaily } from './synthetic';

// Closing prices to show in the samples. SNOW, NBIS and TSM have none, to show what a missing price looks like.
const CLOSES: Record<string, { close: number; seed: number }> = {
  NVDA: { close: 212.4, seed: 2 }, MSFT: { close: 512.75, seed: 1 }, AMD: { close: 241.1, seed: 16 },
  '^GSPC': { close: 7012.35, seed: 5 }, '^IXIC': { close: 24310.9, seed: 14 }, '^VIX': { close: 16.2, seed: 3 },
};

/** Invented prices, scaled to a believable close. */
export function sampleCandles(symbol: string): StoredCandles | null {
  const sample = CLOSES[symbol];
  if (!sample) return null;
  const candles = syntheticDaily(300, sample.seed);
  const scale = sample.close / candles.at(-1)!.c;
  return {
    candles: candles.map(({ t, o, h, l, c, v }) => ({ t, o: o * scale, h: h * scale, l: l * scale, c: c * scale, v })),
    source: 'sample', fetchedAt: '2026-12-24T21:30:00.000Z', stale: false,
  };
}
