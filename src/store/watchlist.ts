import type { Database } from './db';

export function listTickers(db: Database): string[] {
  return db.prepare('SELECT ticker FROM watchlist ORDER BY id').pluck().all() as string[];
}

export function addTicker(db: Database, ticker: string): void {
  db.prepare('INSERT OR IGNORE INTO watchlist (ticker) VALUES (?)').run(ticker.trim().toUpperCase());
}

export function removeTicker(db: Database, ticker: string): void {
  db.prepare('DELETE FROM watchlist WHERE ticker = ?').run(ticker.trim().toUpperCase());
}
