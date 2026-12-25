import { loadSamplePage } from '@/fixtures';
import { companyName } from '@/src/companies/names';
import type { CompanyPageData } from '@/src/contract/types';
import { isFixtureMode, liveDeps, loadLivePage, type LiveDeps } from './live';

export class CompanyNotFoundError extends Error {
  constructor(ticker: string) {
    super(`No company with ticker ${ticker}`);
    this.name = 'CompanyNotFoundError';
  }
}

function samplePage(ticker: string): CompanyPageData | null {
  const page = loadSamplePage(ticker);
  return page && { ...page, company: { ...page.company, name: companyName(ticker, page.company.name) } };
}

/** Live data, or the sample pages when DATA_MODE is `fixtures`. */
export async function getCompanyPage(ticker: string, deps?: LiveDeps, { resultsOnly = false } = {}): Promise<CompanyPageData> {
  const page = !deps && isFixtureMode() ? samplePage(ticker) : await loadLivePage(ticker, deps ?? liveDeps(), resultsOnly);
  if (!page) throw new CompanyNotFoundError(ticker);
  return page;
}
