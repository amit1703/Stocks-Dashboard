// @vitest-environment node
import type { Candle, CandleSource, CandleSourceId } from '@/src/technical/types';
import { CandlesUnavailableError, loadCandles, maxAgeMs } from './candles';
import { getCachedAnyAge } from './cache';
import { openDb } from './db';

const bars = (close: number): Candle[] => [{ t: Date.UTC(2026, 11, 23) / 1000, o: 1, h: 3, l: 1, c: close, v: 10 }];
const source = (id: CandleSourceId, answer: () => Candle[] | null) =>
  ({ id, fetchCandles: vi.fn(async () => answer()) }) satisfies CandleSource;
const down = (id: CandleSourceId) => source(id, () => { throw new Error('down'); });

const open = new Date('2026-12-24T15:00:00Z');
const later = (from: Date, minutes: number) => new Date(from.getTime() + minutes * 60_000);

test('candles are refreshed every 15 minutes in the session and every 12 hours outside it', () => {
  expect(maxAgeMs(open)).toBe(15 * 60_000);
  expect(maxAgeMs(new Date('2026-12-24T22:00:00Z'))).toBe(12 * 3_600_000);
});

test('a fresh answer is stored and reused until it is too old', async () => {
  const db = openDb(':memory:');
  const yahoo = source('yahoo', () => bars(2));
  const first = await loadCandles(db, [yahoo], 'nvda', '1d', open);
  expect(first).toEqual({ candles: bars(2), source: 'yahoo', fetchedAt: open.toISOString(), stale: false });
  expect(await loadCandles(db, [yahoo], 'NVDA', '1d', later(open, 14))).toEqual(first);
  expect(yahoo.fetchCandles).toHaveBeenCalledTimes(1);
  await loadCandles(db, [yahoo], 'NVDA', '1h', later(open, 14));
  expect(yahoo.fetchCandles).toHaveBeenCalledTimes(2);
  await loadCandles(db, [yahoo], 'NVDA', '1d', later(open, 16));
  expect(yahoo.fetchCandles).toHaveBeenCalledTimes(3);
});

test('candles are fetched again after the close, and once more when the closing figures have settled', async () => {
  const db = openDb(':memory:');
  const yahoo = source('yahoo', () => bars(2));
  const at = async (iso: string) => {
    await loadCandles(db, [yahoo], 'NVDA', '1d', new Date(iso));
    return yahoo.fetchCandles.mock.calls.length;
  };
  expect(await at('2026-12-23T20:55:00Z')).toBe(1);
  expect(await at('2026-12-23T21:00:05Z')).toBe(2);
  expect(await at('2026-12-23T21:20:00Z')).toBe(2);
  expect(await at('2026-12-23T21:30:00Z')).toBe(3);
  expect(await at('2026-12-24T08:59:00Z')).toBe(3);
});

test('the second source answers when the first fails or is empty', async () => {
  for (const first of [down('yahoo'), source('yahoo', () => [])]) {
    const db = openDb(':memory:');
    const loaded = await loadCandles(db, [first, source('twelvedata', () => bars(5))], 'NVDA', '1d', open);
    expect(loaded).toMatchObject({ source: 'twelvedata', stale: false });
    expect(getCachedAnyAge(db, 'candles', 'NVDA:1d')?.body).toEqual({ candles: bars(5), source: 'twelvedata' });
  }
});

test('a new answer replaces the stored one whole', async () => {
  const db = openDb(':memory:');
  await loadCandles(db, [source('yahoo', () => [...bars(1), { ...bars(2)[0], t: 9e9 }])], 'NVDA', '1d', open);
  const loaded = await loadCandles(db, [source('yahoo', () => bars(4))], 'NVDA', '1d', later(open, 20));
  expect(loaded?.candles).toEqual(bars(4));
});

test('when every source fails the stored candles are returned as stale', async () => {
  const db = openDb(':memory:');
  await loadCandles(db, [source('yahoo', () => bars(2))], 'NVDA', '1d', open);
  expect(await loadCandles(db, [down('yahoo'), down('twelvedata')], 'NVDA', '1d', later(open, 60)))
    .toEqual({ candles: bars(2), source: 'yahoo', fetchedAt: open.toISOString(), stale: true });
});

test('when every source fails with nothing stored it throws', async () => {
  await expect(loadCandles(openDb(':memory:'), [down('yahoo')], 'NVDA', '1d', open)).rejects.toThrow(CandlesUnavailableError);
});

test('an unknown symbol is null and nothing is stored', async () => {
  const db = openDb(':memory:');
  const second = source('twelvedata', () => bars(1));
  expect(await loadCandles(db, [source('yahoo', () => null), second], 'ZZZZ', '1d', open)).toBeNull();
  expect(second.fetchCandles).not.toHaveBeenCalled();
  expect(getCachedAnyAge(db, 'candles', 'ZZZZ:1d')).toBeNull();
});

test('a symbol with stored candles is not lost when the fallback does not know it', async () => {
  const db = openDb(':memory:');
  await loadCandles(db, [source('yahoo', () => bars(2))], 'NVDA', '1d', open);
  expect(await loadCandles(db, [down('yahoo'), source('twelvedata', () => null)], 'NVDA', '1d', later(open, 60)))
    .toMatchObject({ candles: bars(2), stale: true });
});

test('a fallback that does not know the symbol does not turn an outage into an unknown symbol', async () => {
  await expect(loadCandles(openDb(':memory:'), [down('yahoo'), source('twelvedata', () => null)], 'NVDA', '1d', open))
    .rejects.toThrow(CandlesUnavailableError);
});
