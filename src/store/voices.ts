import type { Video, VideoNotes } from '@/src/voices/types';
import type { Database } from './db';

export interface StoredVideo extends Video { notes: VideoNotes | null; failures: number; triedAt: string | null; }

/** Adds videos that are new. A title that was changed is updated; the notes stay. */
export function saveVideos(db: Database, videos: Video[]): void {
  const insert = db.prepare(`INSERT INTO voice_videos (id, person, title, published_at) VALUES (@id, @personId, @title, @publishedAt)
    ON CONFLICT (id) DO UPDATE SET title = excluded.title`);
  db.transaction(() => { for (const video of videos) insert.run(video); })();
}

/** Newest first. */
export function listVideos(db: Database, since: Date): StoredVideo[] {
  const rows = db.prepare(`SELECT id, person AS personId, title, published_at AS publishedAt, notes, failures, tried_at AS triedAt
    FROM voice_videos WHERE published_at >= ? ORDER BY published_at DESC, id`).all(since.toISOString()) as (Omit<StoredVideo, 'notes'> & { notes: string | null })[];
  return rows.map((row) => ({ ...row, notes: row.notes === null ? null : JSON.parse(row.notes) as VideoNotes }));
}

export const saveNotes = (db: Database, id: string, notes: VideoNotes): void => {
  db.prepare('UPDATE voice_videos SET notes = ? WHERE id = ?').run(JSON.stringify(notes), id);
};

export const recordFailure = (db: Database, id: string, now: Date): void => {
  db.prepare('UPDATE voice_videos SET failures = failures + 1, tried_at = ? WHERE id = ?').run(now.toISOString(), id);
};

/** Lets every video that failed be tried again at once. */
export const forgetFailures = (db: Database): void => { db.prepare('UPDATE voice_videos SET failures = 0, tried_at = NULL WHERE notes IS NULL').run(); };
