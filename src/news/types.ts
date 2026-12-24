export type NewsSourceId = 'sec' | 'finnhub' | 'yahoo' | 'fed' | 'nvidia' | 'trump' | 'marketwatch';
/** filing: sent to the SEC. official: said by the organisation or person itself. article: written about them. */
export type NewsKind = 'filing' | 'official' | 'article';
export type NewsTopic = 'macro' | 'policy' | 'ai';

export interface NewsItem {
  id: string;                  // the address without its query, so that one article in two feeds is one item
  source: NewsSourceId;
  kind: NewsKind;
  publisher: string;           // shown to the reader, for example 'SEC' or 'fool.com'
  title: string;               // as published, never reworded
  summary: string;             // plain text, empty when the source gives none
  url: string;
  publishedAt: string;         // ISO, UTC
  topics: NewsTopic[];
  form?: string;               // filings only, for example '8-K'
  general: boolean;            // about the market, so it is shown whatever the watchlist holds
  tickers: { ticker: string; named: boolean }[]; // named: the title names the company
}
export type StoredNewsItem = NewsItem & { firstSeenAt: string };

export interface NewsLink { publisher: string; title: string; url: string; publishedAt: string; }
export interface NewsStory extends NewsLink {
  id: string;
  kind: NewsKind;
  summary: string;
  topics: NewsTopic[];
  tickers: string[];
  isNew: boolean;              // arrived since the previous visit
  others: NewsLink[];          // the same story elsewhere
}
export interface NewsSourceStatus { source: NewsSourceId; name: string; ok: boolean; note?: string; }
export interface NewsFeed {
  updatedAt: string | null;    // null before the first refresh
  newSince: string | null;     // the previous visit; null on the first one
  stories: NewsStory[];        // the last 7 days, most important first
  filings: NewsStory[];        // older filings, up to 30 days back, newest first
  sources: NewsSourceStatus[];
}
