import type { Lang } from '@/src/i18n/lang';

export type Text = Record<Lang, string>;
export type Mood = 'bullish' | 'bearish' | 'mixed' | 'none';   // none: the video says nothing about it
export type StockMood = 'bullish' | 'bearish' | 'mixed';

export interface Video { id: string; personId: string; title: string; publishedAt: string; }

/** What one video says, as the model wrote it down. The Hebrew of a text is empty while the model gave none. `at` is in seconds from the start. */
export interface VideoNotes {
  summary?: Text;           // what the video is about. Missing in notes from before December 30, 2026
  mood: Mood;
  macro: NotedPoint[];      // the economy, rates, politics, the market as a whole
  companies: NotedPoint[];  // what is expected of companies and industries
  stocks: NotedStock[];
}
export interface NotedPoint { text: Text; at: number | null; }
export interface NotedStock extends NotedPoint { ticker: string; name: string; mood: StockMood; }

/** `kept`: the reader added the video by hand. It can be old, so its date is written in full. */
export interface VideoLink { personId: string; title: string; url: string; publishedAt: string; kept?: boolean; }
export interface Point { text: Text; links: VideoLink[]; }   // links: the videos the text is based on, never empty

/** The picture of everyone together, written from the notes of the videos. */
export interface Picture {
  madeAt: string;
  agree: Point[];
  disagree: Point[];
  people: Record<string, { mood: Mood; macro: Point[]; companies: Point[] }>;
}

export interface StockOpinion { personId: string; mood: StockMood; text: Text; link: VideoLink; }
export interface StockTalk { ticker: string; name: string; opinions: StockOpinion[]; }   // one of each person, the newest

/** What one person said about one stock. `latest` is null when it is all too old to count as a view of now. `earlier`: the newest first. */
export interface PersonOnStock { person: string; name: Text; latest: StockOpinion | null; earlier: StockOpinion[]; }

export interface VoicePerson {
  id: string; name: Text; channel: string; url: string;
  following: boolean;                          // false: new videos are not summarized
  videos: (VideoLink & { id: string; read: boolean })[];   // newest first
}

/** One of the newest videos of everyone together. */
export interface LatestVideo extends VideoLink {
  id: string;
  state: 'read' | 'waiting' | 'failed';        // failed: it is tried again on its own
  seen: boolean;                               // the reader opened it or marked it
  said: { text: Text; url: string | null }[];  // the summary, or in its place the first points of older notes, each with its moment
  stocks: { ticker: string; mood: StockMood }[];
}

export interface VoicesPage {
  enabled: boolean;          // false without a Gemini key
  checkedAt: string | null;  // when the channels were last asked
  working: boolean;
  waiting: number;           // videos that were not summarized yet
  note?: string;
  days: number;              // how far back the screen looks
  latest: LatestVideo[];     // newest first
  picture: Picture | null;
  people: VoicePerson[];
  stocks: StockTalk[];       // those that most people talk about come first
}

/** Why a pasted link was not added. */
export type AddError =
  | 'no_link' | 'other_site' | 'playlist' | 'channel_link'  // it is not what was asked for
  | 'not_found' | 'no_videos' | 'unavailable'
  | 'already'                                               // `name` is followed, or has this video
  | 'many_videos'                                           // a channel that would cost much: send it again with `sure`
  | 'sample';
export interface AddProblem { error: AddError; name?: string; videosAMonth?: number; }
/** `waiting`: how many videos are now summarized because of it. `isNew`: the video brought someone new to the list, who is not followed. */
export interface Added { name: string; waiting: number; isNew?: boolean; videosAMonth?: number | null; page: VoicesPage; }
