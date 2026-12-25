import { mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import BetterSqlite3 from 'better-sqlite3';
import type { Database } from '@/src/store/db';
import { HOUR } from './cached';
import { isFixtureMode, liveDeps } from './live';

/** Outside the project folder, so that deleting the project leaves the copies. scripts/start/ reads the same folder. */
const FOLDER = join(homedir(), 'stocks-dashboard-backups');
const DAILY = 7;    // the newest copies that are kept
const WEEKLY = 4;   // and, of the older ones, the last of each of so many weeks
const COPY = /^app-(\d{4})-(\d\d)-(\d\d)\.db$/;

const two = (n: number) => String(n).padStart(2, '0');
const nameOf = (day: Date) => `app-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}.db`;

/** The number of the week of a copy, from Monday to Sunday. */
function weekOf(name: string): number {
  const [, year, month, day] = COPY.exec(name)!.map(Number);
  return Math.floor((Date.UTC(year, month - 1, day) / (24 * HOUR) + 3) / 7); // January 1, 1970 was a Thursday
}

/** Counts copies and not days, so a site that was not opened for months loses none of them. */
function removeOld(folder: string): void {
  const names = readdirSync(folder).filter((name) => COPY.test(name)).sort().reverse();
  const lastOfWeek = new Map<number, string>();
  for (const name of names.slice(DAILY)) if (!lastOfWeek.has(weekOf(name))) lastOfWeek.set(weekOf(name), name);
  const kept = new Set([...names.slice(0, DAILY), ...[...lastOfWeek.values()].slice(0, WEEKLY)]);
  for (const name of names) if (!kept.has(name)) rmSync(join(folder, name));
}

/** Copies the database into the folder, once a day. Says whether a copy was made. */
export async function backUp(db: Database, folder: string, now: Date): Promise<boolean> {
  mkdirSync(folder, { recursive: true });
  const name = nameOf(now);
  if (readdirSync(folder).includes(name)) return false;
  // SQLite's own copying is safe while the site writes; copying the file is not, because the last changes are in app.db-wal.
  // The copy gets its name only when it is whole.
  const unfinished = join(folder, `${name}.unfinished`);
  rmSync(unfinished, { force: true });
  try {
    await db.backup(unfinished);
    const copy = new BetterSqlite3(unfinished);
    try {
      copy.pragma('journal_mode = DELETE'); // one file, without -wal and -shm beside it
      const state = copy.pragma('quick_check', { simple: true });
      if (state !== 'ok') throw new Error(`The copy is damaged: ${state}`);
    } finally {
      copy.close();
    }
    renameSync(unfinished, join(folder, name));
  } finally {
    rmSync(unfinished, { force: true });
  }
  removeOld(folder);
  return true;
}

const shared = globalThis as { __backupTimer?: ReturnType<typeof setInterval> };

/** Makes the copy of the day when the site starts, and looks every hour whether a new day began. */
export function watchBackups(): void {
  if (isFixtureMode() || shared.__backupTimer) return;
  const check = () => {
    backUp(liveDeps().db, FOLDER, new Date()).catch((error) => console.warn('The daily backup could not be made:', error));
  };
  shared.__backupTimer = setInterval(check, HOUR);
  shared.__backupTimer.unref();
  check();
}
