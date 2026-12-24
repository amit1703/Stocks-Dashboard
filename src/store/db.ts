import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import BetterSqlite3 from 'better-sqlite3';

export type Database = BetterSqlite3.Database;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS cache (
    source TEXT NOT NULL, key TEXT NOT NULL, body TEXT NOT NULL, fetched_at TEXT NOT NULL,
    PRIMARY KEY (source, key)
  );
  CREATE TABLE IF NOT EXISTS calls (source TEXT NOT NULL, at TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS calls_source_at ON calls (source, at);
  CREATE TABLE IF NOT EXISTS tickers (ticker TEXT PRIMARY KEY, cik TEXT NOT NULL, name TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS watchlist (id INTEGER PRIMARY KEY AUTOINCREMENT, ticker TEXT NOT NULL UNIQUE);
`;

export function openDb(path = 'data/app.db'): Database {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new BetterSqlite3(path);
  db.pragma('journal_mode = WAL');
  db.exec(SCHEMA);
  return db;
}
