import type { Database } from './db';

export interface CacheEntry<T> { body: T; fetchedAt: string; }

export function getCachedAnyAge<T>(db: Database, source: string, key: string): CacheEntry<T> | null {
  const row = db.prepare('SELECT body, fetched_at AS fetchedAt FROM cache WHERE source = ? AND key = ?')
    .get(source, key) as { body: string; fetchedAt: string } | undefined;
  return row ? { body: JSON.parse(row.body) as T, fetchedAt: row.fetchedAt } : null;
}

export function fetchedAtOf(db: Database, source: string, key: string): string | null {
  const row = db.prepare('SELECT fetched_at AS fetchedAt FROM cache WHERE source = ? AND key = ?').get(source, key) as { fetchedAt: string } | undefined;
  return row?.fetchedAt ?? null;
}

export function getCached<T>(db: Database, source: string, key: string, maxAgeMs: number): CacheEntry<T> | null {
  const entry = getCachedAnyAge<T>(db, source, key);
  return entry && Date.now() - Date.parse(entry.fetchedAt) <= maxAgeMs ? entry : null;
}

export function putCached(db: Database, source: string, key: string, body: unknown, now = new Date()): void {
  const at = now.toISOString();
  db.transaction(() => {
    db.prepare('INSERT OR REPLACE INTO cache (source, key, body, fetched_at) VALUES (?, ?, ?, ?)')
      .run(source, key, JSON.stringify(body), at);
    recordCall(db, source, now);
  })();
}

// putCached counts as one call. Use this for a call that failed, or for the extra calls behind one entry
// (Alpha Vantage needs three requests per company).
export function recordCall(db: Database, source: string, now = new Date()): void {
  db.prepare('INSERT INTO calls (source, at) VALUES (?, ?)').run(source, now.toISOString());
}

// Counts calls since 00:00 UTC, which is how the daily quota of a source is tracked.
export function countCallsToday(db: Database, source: string, now = new Date()): number {
  return countCallsSince(db, source, new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`));
}

export function countCallsSince(db: Database, source: string, since: Date): number {
  const row = db.prepare('SELECT COUNT(*) AS n FROM calls WHERE source = ? AND at >= ?').get(source, since.toISOString());
  return (row as { n: number }).n;
}
