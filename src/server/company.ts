import { loadSamplePage } from '@/fixtures';
import type { CompanyPageData } from '@/src/contract/types';
import { isFixtureMode, liveDeps, loadLivePage, type LiveDeps } from './live';

export class CompanyNotFoundError extends Error {
  constructor(ticker: string) {
    super(`No company with ticker ${ticker}`);
    this.name = 'CompanyNotFoundError';
  }
}

/** Live data, or the sample pages when DATA_MODE is `fixtures`. */
export async function getCompanyPage(ticker: string, deps?: LiveDeps, { resultsOnly = false } = {}): Promise<CompanyPageData> {
  const page = !deps && isFixtureMode() ? loadSamplePage(ticker) : await loadLivePage(ticker, deps ?? liveDeps(), resultsOnly);
  if (!page) throw new CompanyNotFoundError(ticker);
  return page;
}
