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
export async function fetchAlphaVantageJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`Alpha Vantage answered ${response.status}`);
  return response.json();
}

// The free plan allows about one request per second.
const PAUSE_MS = 1200;
const defaultWait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Asks one of its services. An answer that is a message about the limit or an error is thrown. */
export type AlphaVantageQuery = (service: string, params: Record<string, string>) => Promise<unknown>;

export const alphaVantageQuery = (
  apiKey: string | undefined, fetchJson: (url: string) => Promise<unknown> = fetchAlphaVantageJson,
): AlphaVantageQuery => async (service, params) => {
  const query = Object.entries(params).map(([name, value]) => `&${name}=${encodeURIComponent(value)}`).join('');
  const json = await fetchJson(`https://www.alphavantage.co/query?function=${service}${query}&apikey=${apiKey}`);
  if (json && typeof json === 'object') {
    const reply = json as Record<string, unknown>;
    // These messages can quote the key.
    const text = (message: unknown) => String(message).replaceAll(apiKey!, '<key>');
    const quota = reply.Information ?? reply.Note;
    if (quota) throw new QuotaExceededError(text(quota));
    if (reply['Error Message']) throw new Error(`Alpha Vantage: ${text(reply['Error Message'])}`);
  }
  return json;
};

export function createAlphaVantageSource(
  apiKey: string | undefined,
  fetchJson: (url: string) => Promise<unknown> = fetchAlphaVantageJson,
  wait: (ms: number) => Promise<void> = defaultWait,
): StatementSource {
  const ask = alphaVantageQuery(apiKey, fetchJson);
  const fetchStatement = (name: string, ticker: string) => ask(name, { symbol: ticker });

  return {
    id: 'alphavantage',
    async fetchFacts({ ticker }) {
      if (!apiKey) return [];
      // One at a time, so that a used-up quota stops the remaining calls.
      const income = await fetchStatement('INCOME_STATEMENT', ticker);
      await wait(PAUSE_MS);
      const balance = await fetchStatement('BALANCE_SHEET', ticker);
      await wait(PAUSE_MS);
      const cashFlow = await fetchStatement('CASH_FLOW', ticker);
      return parseAlphaVantage(income, balance, cashFlow);
    },
  };
}
