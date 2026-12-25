// @vitest-environment node
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listBackups, restore } from './restore.mjs';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'restore-')); mkdirSync(join(dir, 'data')); });
afterEach(() => { rmSync(dir, { recursive: true }); });

test('puts the backup in place, and keeps what was there with the files that belong to it', () => {
  for (const end of ['', '-wal', '-shm']) writeFileSync(join(dir, 'data', `app.db${end}`), `old${end}`);
  writeFileSync(join(dir, 'app-2026-12-20.db'), 'backup');
  restore(dir, join(dir, 'app-2026-12-20.db'), new Date(2026, 11, 25, 9, 5, 7));
  const kept = 'app.db.before-restore-2026-12-25-090507';
  expect(readdirSync(join(dir, 'data')).sort()).toEqual(['app.db', kept, `${kept}-shm`, `${kept}-wal`]);
  expect(readFileSync(join(dir, 'data', 'app.db'), 'utf8')).toBe('backup');
  expect(readFileSync(join(dir, 'data', `${kept}-wal`), 'utf8')).toBe('old-wal');
  expect(readFileSync(join(dir, 'app-2026-12-20.db'), 'utf8')).toBe('backup');
});

test('works when app.db was deleted', () => {
  rmSync(join(dir, 'data'), { recursive: true });
  writeFileSync(join(dir, 'app-2026-12-20.db'), 'backup');
  restore(dir, join(dir, 'app-2026-12-20.db'), new Date());
  expect(readdirSync(join(dir, 'data'))).toEqual(['app.db']);
});

test('lists only backups, the newest first', () => {
  for (const name of ['app-2026-12-20.db', 'app-2026-12-25.db', 'app-2026-12-24.db.tmp', 'notes.txt']) writeFileSync(join(dir, name), '');
  expect(listBackups(dir)).toEqual(['app-2026-12-25.db', 'app-2026-12-20.db']);
  expect(listBackups(join(dir, 'none'))).toEqual([]);
});
