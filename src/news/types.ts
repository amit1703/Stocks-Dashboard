export type NewsSourceId = 'sec' | 'finnhub' | 'yahoo' | 'fed' | 'nvidia' | 'trump' | 'marketwatch' | 'wsj';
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
  weak?: true;                 // told only by stock-picking columns, programs or crypto sites
}

/** The filters of the news screen. Each has its own summary. */
export type NewsCategory = 'all' | 'stocks' | 'macro' | 'ai';
export interface NewsPoint { text: string; links: NewsLink[]; } // links: the stories the text is based on, never empty
/** Asked for apart, so that neither waits for the other. */
export type NewsAiPart = 'summary' | 'headlines';
/** What the AI model adds to the news in one language. */
export interface NewsAi {
  enabled: boolean;            // false without a key
  summary: { madeAt: string; categories: Partial<Record<NewsCategory, NewsPoint[]>> } | null;
  translations: Record<string, { title: string; summary: string }>; // by story id; empty in English
  english?: string[];          // ids of stories that stay in English: their source does not allow sending them, or the model does not translate them
  more: boolean;               // headlines are left to translate ahead
  note?: string;               // why nothing is enabled
  failed?: Partial<Record<NewsAiPart, string>>; // why a part is missing or old; it is tried again after a while
}
/** The latest headlines about one company, newest first. */
export interface CompanyNews {
  stories: NewsStory[];
  translations: NewsAi['translations'];
  english?: string[];          // as in NewsAi
  failed?: string;             // why headlines wait for their translation
}
export interface NewsSourceStatus { source: NewsSourceId; name: string; ok: boolean; note?: string; }
export interface NewsFeed {
  updatedAt: string | null;    // null before the first refresh
  newSince: string | null;     // the previous visit; null on the first one
  stories: NewsStory[];        // the last 7 days, most important first
  filings: NewsStory[];        // older filings, up to 30 days back, newest first
  sources: NewsSourceStatus[];
}
