import type { CompanyPageData } from '@/src/contract/types';
import AMD from './pages/AMD.json';
import MSFT from './pages/MSFT.json';
import NBIS from './pages/NBIS.json';
import NVDA from './pages/NVDA.json';
import SNOW from './pages/SNOW.json';
import TSM from './pages/TSM.json';

export const SAMPLE_TICKERS = ['NVDA', 'MSFT', 'AMD', 'SNOW', 'NBIS', 'TSM'] as const;

const PAGES: Record<string, unknown> = { NVDA, MSFT, AMD, SNOW, NBIS, TSM };

/** A fresh copy each time, so a test can change what it gets. */
export function loadSamplePage(ticker: string): CompanyPageData | null {
  const key = ticker.toUpperCase();
  return Object.hasOwn(PAGES, key) ? (structuredClone(PAGES[key]) as CompanyPageData) : null;
}
