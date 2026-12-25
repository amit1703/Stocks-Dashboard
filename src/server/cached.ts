import { getCachedAnyAge, putCached } from '@/src/store/cache';
import type { Database } from '@/src/store/db';
import type { LiveDeps } from './live';

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const running = new WeakMap<Database, Map<string, Promise<unknown>>>();

/** Requests that arrive while the same work is running wait for its result instead of starting it again. */
export function once<T>(db: Database, key: string, work: () => Promise<T>): Promise<T> {
  const tasks = running.get(db) ?? new Map<string, Promise<unknown>>();
  running.set(db, tasks);
  const existing = tasks.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const task = work().finally(() => tasks.delete(key));
  tasks.set(key, task);
  return task;
}

const lastInLine = new WeakMap<Database, Promise<unknown>>();
const PAUSE = 1200; // the free plan of Alpha Vantage allows about one request per second

/** One task at a time, so that the daily limit is checked after the calls of the one before are counted. */
export function inLine<T>(db: Database, work: () => Promise<T>): Promise<T> {
  const task = (lastInLine.get(db) ?? Promise.resolve()).then(work);
  const pause = () => new Promise<void>((resolve) => { setTimeout(resolve, PAUSE); });
  lastInLine.set(db, task.then(pause, pause));
  return task;
}

const isEmptyList = (body: unknown) => Array.isArray(body) && body.length === 0;

export interface Loaded<T> { body: T; fetchedAt: string; error?: unknown }

/** The stored copy while it is fresh, else a new one, else the stored copy whatever its age with the error. */
export async function cached<T>({ db, now }: LiveDeps, source: string, key: string, maxAge: number, load: () => Promise<T>): Promise<Loaded<T>> {
  const stored = getCachedAnyAge<T>(db, source, key);
  if (stored && now().getTime() - Date.parse(stored.fetchedAt) <= maxAge) return stored;
  try {
    const body = await load();
    if (stored && isEmptyList(body) && !isEmptyList(stored.body)) throw new Error(`${source} no longer has figures for ${key}`);
    putCached(db, source, key, body, now());
    return { body, fetchedAt: now().toISOString() };
  } catch (error) {
    if (stored) return { ...stored, error };
    throw error;
  }
}

/** Waits for the work, but no longer than this. A slow answer is still stored for the next time. */
export async function withPatience(work: Promise<unknown>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const patience = new Promise<void>((resolve) => { timer = setTimeout(resolve, ms); });
  await Promise.race([work.then(() => {}), patience]).finally(() => clearTimeout(timer));
}

/** Runs the work for every item, only so many at a time. */
export async function forEachLimited<T>(items: readonly T[], limit: number, work: (item: T) => Promise<void>): Promise<void> {
  const waiting = [...items];
  await Promise.all(Array.from({ length: limit }, async () => {
    while (waiting.length > 0) await work(waiting.shift()!);
  }));
}
