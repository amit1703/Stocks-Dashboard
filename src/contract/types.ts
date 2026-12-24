import type { CardId, MetricId, TileId, Unit } from './ids';

export type SourceId = 'sec' | 'alphavantage' | 'finnhub' | 'manual' | 'computed' | 'sample';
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
export interface CompanyPageData {
  company: { ticker: string; name: string; cik: string; currency: string; companyType: CompanyType;
             fiscalYearEndMonth: number; isForeignFiler: boolean; };
  price: { value: number; currency: string; asOf: string; source: SourceId } | null;
  quarterly: ViewData;
  annual: ViewData;
  notices: Notice[];
  fetchedAt: string;           // ISO timestamp
}
export interface SearchResult { ticker: string; name: string; }
export interface WatchlistItem { ticker: string; name: string; price: number | null; priceAsOf?: string | null; revenueGrowthYoY: number | null;
  /** The latest reported period, its revenue, and the revenue of the periods up to it, oldest first. */
  period?: string | null; revenue?: number | null; currency?: string; revenueTrend?: (number | null)[]; }
