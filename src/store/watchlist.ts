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

/** The tickers in the asked order. Unknown ones are ignored, and those not mentioned follow in their old order. */
export function inOrder(tickers: string[], order: string[]): string[] {
  const asked = [...new Set(order.map((ticker) => ticker.trim().toUpperCase()))].filter((ticker) => tickers.includes(ticker));
  return [...asked, ...tickers.filter((ticker) => !asked.includes(ticker))];
}

export function orderTickers(db: Database, order: string[]): void {
  db.transaction(() => {
    const next = inOrder(listTickers(db), order);
    db.prepare('DELETE FROM watchlist').run();
    for (const ticker of next) addTicker(db, ticker); // the list is shown by the order of adding
  })();
}
