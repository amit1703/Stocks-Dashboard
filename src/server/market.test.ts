// @vitest-environment node
import { openDb } from '@/src/store/db';
import type { Candle } from '@/src/technical/types';
import type { LiveDeps } from './live';
import { loadMood } from './market';

const bars = (closes: number[]): Candle[] => closes.map((c, i) => ({ t: Date.UTC(2026, 11, 1 + i) / 1000, o: c, h: c, l: c, c, v: 0 }));
const depsWith = (fetchCandles: (symbol: string) => Promise<Candle[] | null>) =>
  ({ db: openDb(':memory:'), now: () => new Date('2026-12-24T22:00:00Z'), candleSources: [{ id: 'yahoo', fetchCandles }] }) as unknown as LiveDeps;

test('the VIX is compared with its own last year, without the day itself', async () => {
  const mood = await loadMood(depsWith(async (symbol) => bars(symbol === '^VIX' ? [20, 10, 30, 40, 15] : [100, 101])));
  expect(mood.vix).toEqual({ value: 15, asOf: '2026-12-05T00:00:00.000Z', yearShare: 0.25 });
  expect(mood.indexes.map(({ id, change }) => [id, change])).toEqual([['sp500', expect.closeTo(0.01)], ['nasdaq', expect.closeTo(0.01)]]);
});

test('a figure that cannot be loaded is left out, and the others still show', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const mood = await loadMood(depsWith(async (symbol) => { if (symbol === '^VIX') throw new Error('429'); return bars([100, 101]); }));
  expect(mood.vix).toBeNull();
  expect(mood.indexes).toHaveLength(2);
});
