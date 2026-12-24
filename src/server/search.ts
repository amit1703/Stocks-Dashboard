import { loadSamplePage, SAMPLE_TICKERS } from '@/fixtures';
import type { SearchResult } from '@/src/contract/types';

const MAX_RESULTS = 8;

export async function searchCompanies(q: string): Promise<SearchResult[]> {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  return SAMPLE_TICKERS
    .map((ticker) => ({ ticker, name: loadSamplePage(ticker)!.company.name }))
    .filter(({ ticker, name }) => ticker.toLowerCase().startsWith(query) || name.toLowerCase().includes(query))
    .slice(0, MAX_RESULTS);
}
