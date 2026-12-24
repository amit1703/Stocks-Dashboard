import { loadSamplePage } from '@/fixtures';
import type { CompanyPageData } from '@/src/contract/types';

export class CompanyNotFoundError extends Error {
  constructor(ticker: string) {
    super(`No company with ticker ${ticker}`);
    this.name = 'CompanyNotFoundError';
  }
}

// Serves the sample pages until the integration stage connects live data.
export async function getCompanyPage(ticker: string): Promise<CompanyPageData> {
  const page = loadSamplePage(ticker);
  if (!page) throw new CompanyNotFoundError(ticker);
  return page;
}
