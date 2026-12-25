import type { Lang } from '@/src/i18n/lang';

export type Text = Record<Lang, string>;
export type Mood = 'bullish' | 'bearish' | 'mixed' | 'none';   // none: the video says nothing about it
export type StockMood = 'bullish' | 'bearish' | 'mixed';

export interface Video { id: string; personId: string; title: string; publishedAt: string; }

/** What one video says, as the model wrote it down. `at` is in seconds from the start. */
export interface VideoNotes {
  mood: Mood;
  macro: NotedPoint[];      // the economy, rates, politics, the market as a whole
  companies: NotedPoint[];  // what is expected of companies and industries
  stocks: NotedStock[];
}
export interface NotedPoint { text: Text; at: number | null; }
export interface NotedStock extends NotedPoint { ticker: string; name: string; mood: StockMood; }

export interface VideoLink { personId: string; title: string; url: string; publishedAt: string; }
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

/** What one person said about one stock, the newest first and never empty. */
export interface PersonOnStock { person: string; name: Text; opinions: StockOpinion[]; }

export interface VoicePerson {
  id: string; name: Text; channel: string; url: string;
  videos: (VideoLink & { read: boolean })[];   // newest first
}

export interface VoicesPage {
  enabled: boolean;          // false without a Gemini key
  checkedAt: string | null;  // when the channels were last asked
  working: boolean;
  waiting: number;           // videos that were not summarized yet
  note?: string;
  days: number;              // how far back the screen looks
  picture: Picture | null;
  people: VoicePerson[];
  stocks: StockTalk[];       // those that most people talk about come first
}
