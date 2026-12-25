import { loadSamplePage, SAMPLE_TICKERS } from '@/fixtures';
import { tickersNamed } from '@/src/companies/names';
import type { SearchResult } from '@/src/contract/types';
import { bestFirst, isFixtureMode, liveDeps, searchLive, type LiveDeps } from './live';

export async function searchCompanies(q: string, deps?: LiveDeps): Promise<SearchResult[]> {
  if (deps || !isFixtureMode()) return searchLive(q, deps ?? liveDeps());
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const all = SAMPLE_TICKERS.map((ticker) => ({ ticker, name: loadSamplePage(ticker)!.company.name }));
  const named = tickersNamed(q);
  return bestFirst(q, all.filter(({ ticker }) => named.includes(ticker)),
    all.filter(({ ticker, name }) => ticker.toLowerCase().startsWith(query) || name.toLowerCase().includes(query)));
}
