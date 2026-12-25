import { tidyPosts } from '@/src/news/posts';
import type { NewsItem, StoredNewsItem } from '@/src/news/types';
import type { Database } from './db';

/**
 * Adds new items and new companies on known items. The time an item was first seen never changes. The title of a
 * filing is written here and not by a publisher, so a new wording replaces the stored one.
 */
export function saveNews(db: Database, items: NewsItem[], now: Date): void {
  const insert = db.prepare(`INSERT INTO news
    (id, source, kind, publisher, title, summary, url, topics, form, general, published_at, first_seen_at)
    VALUES (@id, @source, @kind, @publisher, @title, @summary, @url, @topics, @form, @general, @publishedAt, @firstSeenAt)
    ON CONFLICT (id) DO UPDATE SET general = max(general, excluded.general),
      title = CASE WHEN kind = 'filing' THEN excluded.title ELSE title END`);
  const link = db.prepare(`INSERT INTO news_tickers (news_id, ticker, named) VALUES (?, ?, ?)
    ON CONFLICT (news_id, ticker) DO UPDATE SET named = max(named, excluded.named)`);
  db.transaction(() => {
    for (const { tickers, ...item } of items) {
      insert.run({ ...item, form: item.form ?? null, topics: item.topics.join(','), general: Number(item.general), firstSeenAt: now.toISOString() });
      for (const { ticker, named } of tickers) link.run(item.id, ticker, Number(named));
    }
  })();
}

/** Items about the market, and items of the companies in the watchlist. */
export function listNews(db: Database, watchlist: string[], since: Date): StoredNewsItem[] {
  const tickers = db.prepare('SELECT ticker, named FROM news_tickers WHERE news_id = ? ORDER BY ticker');
  const watched = new Set(watchlist);
  type Row = Omit<StoredNewsItem, 'topics' | 'general' | 'tickers' | 'form'> & { topics: string; general: number; form: string | null };
  const rows = db.prepare(`SELECT id, source, kind, publisher, title, summary, url, topics, form, general,
    published_at AS publishedAt, first_seen_at AS firstSeenAt FROM news WHERE published_at >= ?`).all(since.toISOString()) as Row[];
  return tidyPosts(rows.map(({ form, ...row }) => ({
    ...row,
    ...(form !== null && { form }),
    topics: row.topics.split(',').filter(Boolean) as StoredNewsItem['topics'],
    general: row.general === 1,
    tickers: (tickers.all(row.id) as { ticker: string; named: number }[]).map((t) => ({ ticker: t.ticker, named: t.named === 1 })),
  }))).filter((item) => item.general || item.tickers.some((t) => watched.has(t.ticker)));
}

export function deleteNewsBefore(db: Database, before: Date): void {
  db.transaction(() => {
    db.prepare('DELETE FROM news WHERE published_at < ?').run(before.toISOString());
    db.prepare('DELETE FROM news_tickers WHERE news_id NOT IN (SELECT id FROM news)').run();
    db.prepare('DELETE FROM news_translations WHERE news_id NOT IN (SELECT id FROM news)').run();
  })();
}

export interface Translation { id: string; title: string; summary: string; }

export function saveTranslations(db: Database, lang: string, translations: Translation[]): void {
  const insert = db.prepare('INSERT OR REPLACE INTO news_translations (news_id, lang, title, summary) VALUES (?, ?, ?, ?)');
  db.transaction(() => { for (const { id, title, summary } of translations) insert.run(id, lang, title, summary); })();
}

export const listTranslations = (db: Database, lang: string): Translation[] =>
  db.prepare('SELECT news_id AS id, title, summary FROM news_translations WHERE lang = ?').all(lang) as Translation[];

export function getNewsState<T>(db: Database, key: string): T | null {
  const value = db.prepare('SELECT value FROM news_state WHERE key = ?').pluck().get(key) as string | undefined;
  return value === undefined ? null : JSON.parse(value) as T;
}

export function setNewsState(db: Database, key: string, value: unknown): void {
  db.prepare('INSERT OR REPLACE INTO news_state (key, value) VALUES (?, ?)').run(key, JSON.stringify(value));
}
