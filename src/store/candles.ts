import { isRegularSession } from '@/src/technical/candles';
import type { Candle, CandleSource, CandleSourceId, FetchInterval } from '@/src/technical/types';
import { fetchedAtOf, getCachedAnyAge, putCached } from './cache';
import type { Database } from './db';

const CACHE = 'candles';
const MINUTE = 60_000;
const SETTLING = 30 * MINUTE;

export interface StoredCandles { candles: Candle[]; source: CandleSourceId; fetchedAt: string; stale: boolean; }

export class CandlesUnavailableError extends Error {}

/** How old stored candles may be: 15 minutes while the session is open, 12 hours otherwise. */
export function maxAgeMs(now: Date): number {
  return isRegularSession(now) ? 15 * MINUTE : 12 * 60 * MINUTE;
}

/**
 * Candles fetched in the session hold an unfinished bar, and just after it the closing auction may still be missing.
 * So stored candles are not reused across the close, nor across the moment half an hour later.
 */
export function isFresh(fetchedAt: string, now: Date, maxAge = maxAgeMs(now)): boolean {
  const fetched = new Date(fetchedAt);
  const sameSide = (delay: number) => isRegularSession(new Date(fetched.getTime() - delay))
    === isRegularSession(new Date(now.getTime() - delay));
  return now.getTime() - fetched.getTime() <= maxAge && sameSide(0) && sameSide(SETTLING);
}

/** When the stored candles were fetched, without reading them. */
export function candlesFetchedAt(db: Database, ticker: string, interval: FetchInterval): string | null {
  return fetchedAtOf(db, CACHE, `${ticker.toUpperCase()}:${interval}`);
}

/** The stored candles whatever their age, without asking any source. */
export function storedCandles(db: Database, ticker: string, interval: FetchInterval): StoredCandles | null {
  const entry = getCachedAnyAge<{ candles: Candle[]; source: CandleSourceId }>(db, CACHE, `${ticker.toUpperCase()}:${interval}`);
  return entry && { ...entry.body, fetchedAt: entry.fetchedAt, stale: false };
}

/**
 * Stored candles while they are fresh; otherwise the first source that answers, whose candles replace the stored ones
 * whole. When every source fails, the stored candles with `stale: true`, or CandlesUnavailableError with none stored.
 * null when a source does not know the symbol. That counts as a failure instead when candles of it are stored, or when
 * an earlier source failed: the fallback knows fewer symbols, and an outage must not look like an unknown ticker.
 */
export async function loadCandles(
  db: Database, sources: CandleSource[], ticker: string, interval: FetchInterval, now: Date,
): Promise<StoredCandles | null> {
  const symbol = ticker.toUpperCase();
  const key = `${symbol}:${interval}`;
  const entry = getCachedAnyAge<{ candles: Candle[]; source: CandleSourceId }>(db, CACHE, key);
  if (entry && isFresh(entry.fetchedAt, now)) return { ...entry.body, fetchedAt: entry.fetchedAt, stale: false };

  const failures: unknown[] = [];
  for (const source of sources) {
    try {
      const candles = await source.fetchCandles(symbol, interval);
      if (candles === null && !entry && failures.length === 0) return null;
      if (!candles?.length) throw new Error(`${source.id} has no candles for ${key}`);
      putCached(db, CACHE, key, { candles, source: source.id }, now);
      return { candles, source: source.id, fetchedAt: now.toISOString(), stale: false };
    } catch (error) {
      failures.push(error);
    }
  }
  if (entry) return { ...entry.body, fetchedAt: entry.fetchedAt, stale: true };
  throw new CandlesUnavailableError(`No source has candles for ${key}`, { cause: failures });
}
