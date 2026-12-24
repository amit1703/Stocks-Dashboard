// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from './db';
import { addTicker, listTickers } from './watchlist';

test('creates the folder and the tables, and keeps the data between openings', () => {
  const dir = mkdtempSync(join(tmpdir(), 'store-'));
  try {
    const path = join(dir, 'new', 'app.db');
    const first = openDb(path);
    addTicker(first, 'NBIS');
    first.close();
    const second = openDb(path);
    expect(listTickers(second)).toEqual(['NBIS']);
    second.close();
  } finally {
    rmSync(dir, { recursive: true });
  }
});
