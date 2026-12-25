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
  CREATE TABLE IF NOT EXISTS news (
    id TEXT PRIMARY KEY, source TEXT NOT NULL, kind TEXT NOT NULL, publisher TEXT NOT NULL,
    title TEXT NOT NULL, summary TEXT NOT NULL, url TEXT NOT NULL, topics TEXT NOT NULL, form TEXT,
    general INTEGER NOT NULL, published_at TEXT NOT NULL, first_seen_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS news_published ON news (published_at);
  CREATE TABLE IF NOT EXISTS news_tickers (
    news_id TEXT NOT NULL, ticker TEXT NOT NULL, named INTEGER NOT NULL, PRIMARY KEY (news_id, ticker)
  );
  CREATE TABLE IF NOT EXISTS news_translations (
    news_id TEXT NOT NULL, lang TEXT NOT NULL, title TEXT NOT NULL, summary TEXT NOT NULL, PRIMARY KEY (news_id, lang)
  );
  CREATE TABLE IF NOT EXISTS news_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS ai_spending (at TEXT NOT NULL, part TEXT NOT NULL, dollars REAL NOT NULL);
  CREATE INDEX IF NOT EXISTS ai_spending_at ON ai_spending (at);
  CREATE TABLE IF NOT EXISTS voice_videos (
    id TEXT PRIMARY KEY, person TEXT NOT NULL, title TEXT NOT NULL, published_at TEXT NOT NULL,
    notes TEXT, failures INTEGER NOT NULL DEFAULT 0, tried_at TEXT
  );
  CREATE TABLE IF NOT EXISTS voice_kept (video_id TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS voice_people (
    position INTEGER PRIMARY KEY AUTOINCREMENT, channel_id TEXT NOT NULL UNIQUE, name TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS technical_marks (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ticker TEXT NOT NULL, kind TEXT NOT NULL, value REAL NOT NULL,
    UNIQUE (ticker, kind, value)
  );
`;

// Raise it when figures that are already stored have to be made again, and say below which.
const VERSION = 1;

/** Forgets stored figures that an older version worked out differently. They are loaded again when they are needed. */
function forgetOutdatedFigures(db: Database): void {
  const version = db.pragma('user_version', { simple: true }) as number;
  if (version >= VERSION) return;
  db.transaction(() => {
    // 1: the revenue of banks, brokers and lenders, and warnings about stock splits that never were.
    db.exec(`DELETE FROM cache WHERE source = 'sec-facts' OR (source = 'page' AND body LIKE '%possibleSplit%')`);
    db.pragma(`user_version = ${VERSION}`);
  })();
}

export function openDb(path = 'data/app.db'): Database {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new BetterSqlite3(path);
  db.pragma('journal_mode = WAL');
  db.exec(SCHEMA);
  forgetOutdatedFigures(db);
  return db;
}
