import { z } from 'zod';
import type { PriceSource } from '@/src/sources/types';

const quoteSchema = z.object({ c: z.number(), t: z.number().optional() });

// The key is part of the URL, so errors name the service and never the URL.
async function defaultFetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Finnhub answered ${response.status}`);
  return response.json();
}

export function createFinnhubPriceSource(
  apiKey: string | undefined,
  fetchJson: (url: string) => Promise<unknown> = defaultFetchJson,
): PriceSource {
  return {
    id: 'finnhub',
    async fetchQuote(ticker) {
      if (!apiKey) return null;
      const { c, t } = quoteSchema.parse(
        await fetchJson(`https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(ticker)}&token=${apiKey}`));
      if (c <= 0 || !t) return null; // Finnhub answers zeros for a symbol it does not know
      return { value: c, currency: 'USD', asOf: new Date(t * 1000).toISOString(), source: 'finnhub' };
    },
  };
}
