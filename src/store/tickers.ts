import { z } from 'zod';
import type { SearchResult } from '@/src/contract/types';
import type { Database } from './db';

export interface TickerRow { ticker: string; cik: string; name: string; }

const secTickersSchema = z.record(z.string(), z.object({
  cik_str: z.number(), ticker: z.string(), title: z.string(),
}));

// The shape of https://www.sec.gov/files/company_tickers.json
export function parseSecTickers(json: unknown): TickerRow[] {
  return Object.values(secTickersSchema.parse(json)).map((row) => ({
    ticker: row.ticker.toUpperCase(),
    cik: String(row.cik_str).padStart(10, '0'),
    name: row.title,
  }));
}

export function replaceTickers(db: Database, rows: TickerRow[]): void {
  const insert = db.prepare('INSERT OR REPLACE INTO tickers (ticker, cik, name) VALUES (@ticker, @cik, @name)');
  db.transaction(() => {
    db.prepare('DELETE FROM tickers').run();
    for (const row of rows) insert.run(row);
  })();
}

export function findTicker(db: Database, ticker: string): TickerRow | null {
  const row = db.prepare('SELECT ticker, cik, name FROM tickers WHERE ticker = ?').get(ticker.trim().toUpperCase());
  return (row as TickerRow | undefined) ?? null;
}

// Equal matches keep the order of the SEC file, which lists larger companies first.
export function searchTickers(db: Database, q: string, limit = 8): SearchResult[] {
  const query = q.trim().toUpperCase();
  if (!query) return [];
  return db.prepare(`
    SELECT ticker, name FROM tickers
    WHERE instr(ticker, @query) = 1 OR instr(upper(name), @query) > 0
    ORDER BY CASE
      WHEN ticker = @query THEN 0
      WHEN instr(ticker, @query) = 1 THEN 1
      WHEN instr(upper(name), @query) = 1 THEN 2
      WHEN instr(upper(name), ' ' || @query) > 0 THEN 3
      ELSE 4 END, rowid
    LIMIT @limit
  `).all({ query, limit }) as SearchResult[];
}
