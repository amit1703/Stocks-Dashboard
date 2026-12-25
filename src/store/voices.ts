import type { Channel } from '@/src/voices/lookup';
import type { Video, VideoNotes } from '@/src/voices/types';
import type { Database } from './db';

/** `kept`: the reader added it by hand, so it does not leave the screen with time. */
export interface StoredVideo extends Video { notes: VideoNotes | null; failures: number; triedAt: string | null; kept: boolean; }

/** Adds videos that are new. A title that was changed is updated; the notes stay. */
export function saveVideos(db: Database, videos: Video[]): void {
  const insert = db.prepare(`INSERT INTO voice_videos (id, person, title, published_at) VALUES (@id, @personId, @title, @publishedAt)
    ON CONFLICT (id) DO UPDATE SET title = excluded.title`);
  db.transaction(() => { for (const video of videos) insert.run(video); })();
}

/** The videos since then and those that were added by hand, the newest first. */
export function listVideos(db: Database, since: Date): StoredVideo[] {
  const rows = db.prepare(`SELECT id, person AS personId, title, published_at AS publishedAt, notes, failures, tried_at AS triedAt, video_id IS NOT NULL AS kept
    FROM voice_videos LEFT JOIN voice_kept ON video_id = id WHERE published_at >= ? OR video_id IS NOT NULL ORDER BY published_at DESC, id`)
    .all(since.toISOString()) as (Omit<StoredVideo, 'notes' | 'kept'> & { notes: string | null; kept: number })[];
  return rows.map((row) => ({ ...row, kept: row.kept === 1, notes: row.notes === null ? null : JSON.parse(row.notes) as VideoNotes }));
}

/** Deletes the videos from before then, with their notes. Those that were added by hand stay. */
export const deleteVideos = (db: Database, before: Date): void => {
  db.prepare('DELETE FROM voice_videos WHERE published_at < ? AND id NOT IN (SELECT video_id FROM voice_kept)').run(before.toISOString());
};

export const saveNotes = (db: Database, id: string, notes: VideoNotes): void => {
  db.prepare('UPDATE voice_videos SET notes = ? WHERE id = ?').run(JSON.stringify(notes), id);
};

/** Lets a video be watched anew. */
export const forgetNotes = (db: Database, id: string): void => {
  db.prepare('UPDATE voice_videos SET notes = NULL, failures = 0, tried_at = NULL WHERE id = ?').run(id);
};

export const recordFailure = (db: Database, id: string, now: Date): void => {
  db.prepare('UPDATE voice_videos SET failures = failures + 1, tried_at = ? WHERE id = ?').run(now.toISOString(), id);
};

/** Lets every video that failed be tried again at once. */
export const forgetFailures = (db: Database): void => { db.prepare('UPDATE voice_videos SET failures = 0, tried_at = NULL WHERE notes IS NULL').run(); };

export const keepVideo = (db: Database, id: string): void => { db.prepare('INSERT OR IGNORE INTO voice_kept (video_id) VALUES (?)').run(id); };
export const isKept = (db: Database, id: string): boolean => db.prepare('SELECT 1 FROM voice_kept WHERE video_id = ?').get(id) !== undefined;

/** The channels that were added on the screen, in the order they were added. */
export const listChannels = (db: Database): Channel[] => db.prepare('SELECT channel_id AS channelId, name FROM voice_people ORDER BY position').all() as Channel[];
export const addChannel = (db: Database, channel: Channel): void => {
  db.prepare('INSERT OR IGNORE INTO voice_people (channel_id, name) VALUES (@channelId, @name)').run(channel);
};
