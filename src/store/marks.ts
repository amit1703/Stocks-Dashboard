import type { Mark, MarkKind } from '@/src/technical/types';
import type { Database } from './db';

export function listMarks(db: Database, ticker: string): Mark[] {
  return db.prepare('SELECT id, ticker, kind, value FROM technical_marks WHERE ticker = ? ORDER BY id').all(ticker) as Mark[];
}

/** The same mark twice is one mark. */
export function addMark(db: Database, ticker: string, kind: MarkKind, value: number): Mark {
  db.prepare('INSERT OR IGNORE INTO technical_marks (ticker, kind, value) VALUES (?, ?, ?)').run(ticker, kind, value);
  return db.prepare('SELECT id, ticker, kind, value FROM technical_marks WHERE ticker = ? AND kind = ? AND value = ?')
    .get(ticker, kind, value) as Mark;
}

export function removeMark(db: Database, ticker: string, id: number): void {
  db.prepare('DELETE FROM technical_marks WHERE id = ? AND ticker = ?').run(id, ticker);
}
