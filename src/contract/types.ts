import type { CardId, MetricId, TileId, Unit } from './ids';

export type SourceId = 'sec' | 'alphavantage' | 'yahoo' | 'twelvedata' | 'manual' | 'computed' | 'sample';
export type CompanyType = 'hyperscaler' | 'semiconductor' | 'software' | 'other';
export type PointFlag = 'derived' | 'splitAdjusted' | 'possibleSplit';
export interface Period {
  key: string;                 // 'FY2027-Q3' or 'FY2026'
  fiscalYear: number;          // named for the calendar year in which the fiscal year ends
  fiscalQuarter: 1 | 2 | 3 | 4 | null;   // null for an annual period
  label: string;               // 'Q3 FY27' or 'FY26'
  start: string; end: string;  // ISO dates
  calendarLabel: string;       // 'Aug–Oct 2026' or 'Feb 2025–Jan 2026'
}
export interface DataPoint {
  period: string;              // Period.key
  value: number | null;
  qoq: number | null;          // vs previous period; null in annual view
  yoy: number | null;          // vs same quarter a year earlier, or previous year in annual view
  source: SourceId;
  flags?: PointFlag[];
}
export interface Series { metric: MetricId; unit: Unit; changeUnit: 'pct' | 'pp'; points: DataPoint[]; }
export type CardStatus = 'ok' | 'partial' | 'notReported' | 'unavailable';
export interface CardData { id: CardId; status: CardStatus; series: Series[]; note?: string; sourceLabel: string; }
export interface Tile { id: TileId; metric: MetricId; unit: Unit; changeUnit: 'pct' | 'pp';
  value: number | null; qoq: number | null; yoy: number | null; period: string; }
export interface ViewData { periods: Period[]; tiles: Tile[]; cards: CardData[]; }   // periods oldest first
export interface Notice { level: 'info' | 'warn'; text: string; }
/** The price of a stock, the same on every screen: from the daily candles of the technical chart. */
export interface StockPrice {
  value: number; currency: string;
  asOf: string;                // the trading day, as an ISO timestamp at 00:00 UTC
  change: number | null;       // from the close before: 0.012 is up 1.2%
  high52w: number; low52w: number;
  source: SourceId;
}
/** date: '2027-02-24'. estimated: not a known date, but the week in which the company reported a year ago. */
export interface NextReport { date: string; estimated: boolean }
export interface CompanyPageData {
  company: { ticker: string; name: string; cik: string; currency: string; companyType: CompanyType;
             fiscalYearEndMonth: number; isForeignFiler: boolean;
             /** A bank, broker or lender, which shows fewer figures. Pages stored before this was known lack it. */
             isFinancial?: boolean; };
  price: StockPrice | null;
  nextReport: NextReport | null;
  quarterly: ViewData;
  annual: ViewData;
  notices: Notice[];
  fetchedAt: string;           // ISO timestamp
}
export interface SearchResult { ticker: string; name: string; }
/** One line about the market. asOf and change as in StockPrice. */
export interface MarketIndex { id: 'sp500' | 'nasdaq'; value: number; change: number | null; asOf: string; trend: number[] } // trend: as in WatchlistItem.priceTrend
/** What the news screen says about the whole market. yearShare: of the closes of the last year, the share that was lower. */
export interface MarketMood { indexes: MarketIndex[]; vix: { value: number; asOf: string; yearShare: number } | null }
export interface WatchlistItem {
  ticker: string; name: string;
  price: StockPrice | null;
  priceTrend: number[];             // closing prices of the last three months, oldest first
  nextReport: NextReport | null;
}
