import type { AiPart } from '@/src/ai/spending';
import type { Database } from './db';

export function recordSpending(db: Database, part: AiPart, dollars: number, now: Date): void {
  db.prepare('INSERT INTO ai_spending (at, part, dollars) VALUES (?, ?, ?)').run(now.toISOString(), part, dollars);
}

/** What each part cost since then, in dollars, the largest first. */
export const listSpending = (db: Database, since: Date): { part: AiPart; dollars: number }[] =>
  db.prepare('SELECT part, SUM(dollars) AS dollars FROM ai_spending WHERE at >= ? GROUP BY part HAVING SUM(dollars) > 0 ORDER BY dollars DESC')
    .all(since.toISOString()) as { part: AiPart; dollars: number }[];
