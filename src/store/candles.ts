import { isRegularSession } from '@/src/technical/candles';
import type { Candle, CandleSource, CandleSourceId, FetchInterval } from '@/src/technical/types';
import { getCachedAnyAge, putCached } from './cache';
import type { Database } from './db';

const CACHE = 'candles';
const MINUTE = 60_000;

export interface StoredCandles { candles: Candle[]; source: CandleSourceId; fetchedAt: string; stale: boolean; }

export class CandlesUnavailableError extends Error {}

/** How old stored candles may be: 15 minutes while the session is open, 12 hours otherwise. */
export function maxAgeMs(now: Date): number {
  return isRegularSession(now) ? 15 * MINUTE : 12 * 60 * MINUTE;
}

/** Candles fetched in the session hold an unfinished bar, so they are not reused after it closes. */
function isFresh(fetchedAt: string, now: Date): boolean {
  const fetched = new Date(fetchedAt);
  return now.getTime() - fetched.getTime() <= maxAgeMs(now) && isRegularSession(fetched) === isRegularSession(now);
}

/**
 * Stored candles while they are fresh; otherwise the first source that answers, whose candles replace the stored ones
 * whole. When every source fails, the stored candles with `stale: true`, or CandlesUnavailableError with none stored.
 * null when a source does not know the symbol, unless candles of it are stored: then that source counts as failed.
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
      if (candles === null && !entry) return null;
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
