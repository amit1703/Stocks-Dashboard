import type { StatementSource } from '@/src/sources/types';
import { parseAlphaVantage } from './parse';

export { parseAlphaVantage };

export class QuotaExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuotaExceededError';
  }
}

// The key is part of the URL, so errors name the service and never the URL.
async function defaultFetchJson(url: string): Promise<unknown> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Alpha Vantage answered ${response.status}`);
  return response.json();
}

export function createAlphaVantageSource(
  apiKey: string | undefined,
  fetchJson: (url: string) => Promise<unknown> = defaultFetchJson,
): StatementSource {
  async function fetchStatement(name: string, ticker: string): Promise<unknown> {
    const json = await fetchJson(
      `https://www.alphavantage.co/query?function=${name}&symbol=${encodeURIComponent(ticker)}&apikey=${apiKey}`);
    if (json && typeof json === 'object') {
      const message = (json as Record<string, unknown>).Information ?? (json as Record<string, unknown>).Note;
      if (message) throw new QuotaExceededError(String(message));
    }
    return json;
  }

  return {
    id: 'alphavantage',
    async fetchFacts({ ticker }) {
      if (!apiKey) return [];
      // One at a time, so that a used-up quota stops the remaining calls.
      const income = await fetchStatement('INCOME_STATEMENT', ticker);
      const balance = await fetchStatement('BALANCE_SHEET', ticker);
      const cashFlow = await fetchStatement('CASH_FLOW', ticker);
      return parseAlphaVantage(income, balance, cashFlow);
    },
  };
}
