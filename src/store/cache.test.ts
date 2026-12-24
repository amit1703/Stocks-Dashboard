// @vitest-environment node
import { countCallsToday, getCached, getCachedAnyAge, putCached, recordCall } from './cache';
import { openDb } from './db';

const HOUR = 3_600_000;

test('returns what was stored, with the time it was fetched', () => {
  const db = openDb(':memory:');
  const now = new Date();
  putCached(db, 'sec', 'facts/NVDA', { a: [1, 2] }, now);
  expect(getCached(db, 'sec', 'facts/NVDA', 24 * HOUR)).toEqual({ body: { a: [1, 2] }, fetchedAt: now.toISOString() });
  expect(getCached(db, 'finnhub', 'facts/NVDA', 24 * HOUR)).toBeNull();
});

test('an entry older than the limit is only available at any age', () => {
  const db = openDb(':memory:');
  putCached(db, 'sec', 'k', 'old', new Date(Date.now() - 25 * HOUR));
  expect(getCached(db, 'sec', 'k', 24 * HOUR)).toBeNull();
  expect(getCachedAnyAge(db, 'sec', 'k')?.body).toBe('old');
  expect(getCachedAnyAge(db, 'sec', 'missing')).toBeNull();
});

test('a second put replaces the body and still counts as a call', () => {
  const db = openDb(':memory:');
  const now = new Date('2026-12-24T10:00:00Z');
  putCached(db, 'alphavantage', 'k', 1, now);
  putCached(db, 'alphavantage', 'k', 2, now);
  putCached(db, 'sec', 'k', 3, now);
  expect(getCachedAnyAge(db, 'alphavantage', 'k')?.body).toBe(2);
  expect(countCallsToday(db, 'alphavantage', now)).toBe(2);
});

test('the call count starts again at 00:00 UTC', () => {
  const db = openDb(':memory:');
  putCached(db, 'alphavantage', 'a', 1, new Date('2026-12-23T23:59:59Z'));
  putCached(db, 'alphavantage', 'b', 1, new Date('2026-12-24T00:00:00Z'));
  expect(countCallsToday(db, 'alphavantage', new Date('2026-12-24T12:00:00Z'))).toBe(1);
});

test('a call that stores nothing can be counted too', () => {
  const db = openDb(':memory:');
  const now = new Date('2026-12-24T10:00:00Z');
  recordCall(db, 'alphavantage', now);
  recordCall(db, 'alphavantage', now);
  expect(countCallsToday(db, 'alphavantage', now)).toBe(2);
});
