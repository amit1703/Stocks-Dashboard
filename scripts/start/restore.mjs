import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

/** The same folder as in src/server/backup.ts. */
export const BACKUPS = join(homedir(), 'stocks-dashboard-backups');

/** The names of the backups in a folder, the newest first. */
export const listBackups = (folder = BACKUPS) =>
  (existsSync(folder) ? readdirSync(folder) : []).filter((name) => /^app-\d{4}-\d\d-\d\d\.db$/.test(name)).sort().reverse();

/** Puts a backup in the place of data/app.db. What was there is kept beside it. The site must not be running. */
export function restore(root, backup, now) {
  const two = (n) => String(n).padStart(2, '0');
  const day = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join('-');
  const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(two).join('');
  const file = join(root, 'data', 'app.db');
  mkdirSync(join(root, 'data'), { recursive: true });
  // -wal and -shm move too: beside another app.db they would damage it.
  for (const end of ['', '-wal', '-shm']) {
    if (existsSync(file + end)) renameSync(file + end, `${file}.before-restore-${day}-${time}${end}`);
  }
  copyFileSync(backup, file);
}
