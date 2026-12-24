import type { BaseMetricId } from '@/src/contract/ids';
import type { SourceId } from '@/src/contract/types';

export interface CompanyRef { ticker: string; cik: string; }
export interface RawFact {
  metric: BaseMetricId;
  start: string | null;        // null for point-in-time (balance sheet) facts
  end: string;
  value: number;
  currency: string | null;     // 'USD', 'TWD', … ; null for share counts
  form: string;                // '10-Q', '10-K', '20-F', '6-K', 'AV', 'manual'
  filed: string;               // ISO date
  source: SourceId;
}
export interface StatementSource { id: SourceId; fetchFacts(company: CompanyRef): Promise<RawFact[]>; }
export interface PriceQuote { value: number; currency: string; asOf: string; source: SourceId; }
export interface PriceSource { id: SourceId; fetchQuote(ticker: string): Promise<PriceQuote | null>; }
