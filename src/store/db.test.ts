// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getCachedAnyAge, putCached } from './cache';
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

test('an update forgets only the figures that it works out differently', () => {
  const dir = mkdtempSync(join(tmpdir(), 'store-'));
  try {
    const path = join(dir, 'app.db');
    const old = openDb(path);
    old.pragma('user_version = 0');
    addTicker(old, 'SOFI');
    old.exec("INSERT INTO news_translations VALUES ('1', 'he', 'כותרת', '')");
    putCached(old, 'sec-facts', '1', []);
    putCached(old, 'page', 'SOFI', { flags: ['possibleSplit'] });
    putCached(old, 'page', 'NVDA', {});
    putCached(old, 'review', 'NVDA', 'text');
    old.close();
    const db = openDb(path);
    const isStored = (source: string, key: string) => getCachedAnyAge(db, source, key) !== null;
    expect([isStored('sec-facts', '1'), isStored('page', 'SOFI')]).toEqual([false, false]);
    expect([isStored('page', 'NVDA'), isStored('review', 'NVDA')]).toEqual([true, true]);
    expect(listTickers(db)).toEqual(['SOFI']);
    expect(db.prepare('SELECT title FROM news_translations').all()).toEqual([{ title: 'כותרת' }]);
    putCached(db, 'sec-facts', '1', []);
    db.close();
    const again = openDb(path);
    expect(getCachedAnyAge(again, 'sec-facts', '1')).not.toBeNull(); // once, not at every start
    again.close();
  } finally {
    rmSync(dir, { recursive: true });
  }
});
