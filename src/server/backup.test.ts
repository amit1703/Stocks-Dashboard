// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import BetterSqlite3 from 'better-sqlite3';
import { openDb, type Database } from '@/src/store/db';
import { addTicker, listTickers } from '@/src/store/watchlist';
import { backUp } from './backup';

let dir: string;
let copies: string;
let db: Database;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'backup-'));
  copies = join(dir, 'copies');
  db = openDb(join(dir, 'app.db'));
});
afterEach(() => {
  db.close();
  rmSync(dir, { recursive: true });
});

const noon = (day: number) => new Date(2026, 11, day, 12);

test('copies what was just written, while the site has the file open', async () => {
  addTicker(db, 'NBIS'); // still only in the -wal file beside app.db
  await backUp(db, copies, noon(25));
  expect(readdirSync(copies)).toEqual(['app-2026-12-25.db']); // one whole file, with nothing beside it
  const copy = new BetterSqlite3(join(copies, 'app-2026-12-25.db'), { readonly: true });
  expect(listTickers(copy)).toEqual(['NBIS']);
  copy.close();
});

test('makes one copy a day', async () => {
  expect(await backUp(db, copies, noon(24))).toBe(true);
  expect(await backUp(db, copies, new Date(2026, 11, 24, 23, 59))).toBe(false);
  expect(await backUp(db, copies, new Date(2026, 11, 25, 0, 1))).toBe(true);
  expect(readdirSync(copies)).toEqual(['app-2026-12-24.db', 'app-2026-12-25.db']);
});

test('keeps the last seven copies and one of each of the four weeks before, and touches no other file', async () => {
  await backUp(db, copies, new Date(2026, 9, 1, 12));
  writeFileSync(join(copies, 'my notes.txt'), '');
  for (let day = 2; day <= 80; day++) await backUp(db, copies, new Date(2026, 9, day, 12));
  const kept = readdirSync(copies);
  expect(kept).toContain('my notes.txt');
  expect(kept.filter((name) => name.startsWith('app-'))).toEqual([
    'app-2026-11-22.db', 'app-2026-11-29.db', 'app-2026-12-06.db', // Sundays, the last day of a week
    'app-2026-12-12.db', // the last day of its week that is not among the seven
    'app-2026-12-13.db', 'app-2026-12-14.db', 'app-2026-12-15.db', 'app-2026-12-16.db',
    'app-2026-12-17.db', 'app-2026-12-18.db', 'app-2026-12-19.db',
  ]);
});

test('a copy that failed leaves nothing that looks like a backup, and removes no older one', async () => {
  await backUp(db, copies, noon(24));
  const closed = openDb(join(dir, 'other.db'));
  closed.close();
  await expect(backUp(closed, copies, noon(25))).rejects.toThrow();
  expect(existsSync(join(copies, 'app-2026-12-25.db'))).toBe(false);
  expect(existsSync(join(copies, 'app-2026-12-24.db'))).toBe(true);
});
