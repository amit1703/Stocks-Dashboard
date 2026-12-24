import { z } from 'zod';
import { newYorkTime } from '@/src/technical/candles';
import type { CandleSource, FetchInterval } from '@/src/technical/types';

const INTERVAL: Record<FetchInterval, string> = { '1d': '1day', '1h': '1h', '5m': '5min' };

const figure = z.string().min(1).transform(Number).pipe(z.number());
const answerSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('ok'),
    values: z.array(z.object({
      datetime: z.string().regex(/^\d{4}-\d\d-\d\d( \d\d:\d\d:\d\d)?$/),
      open: figure, high: figure, low: figure, close: figure, volume: figure,
    })),
  }),
  z.object({ status: z.literal('error'), code: z.number() }),
]);

// The key is part of the URL, so errors name the service and never the URL.
async function defaultFetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  // The body of these two says that the symbol is unknown.
  if (!response.ok && response.status !== 400 && response.status !== 404) {
    throw new Error(`Twelve Data answered ${response.status}`);
  }
  return response.json();
}

/** '2026-12-24' is 00:00 UTC of that date; '2026-12-24 12:55:00' is wall time in New York. */
function unixSeconds(datetime: string): number {
  const asUtc = Date.parse(`${datetime.replace(' ', 'T')}${datetime.includes(' ') ? 'Z' : 'T00:00:00Z'}`) / 1000;
  if (!datetime.includes(' ')) return asUtc;
  const { date, minutes } = newYorkTime(asUtc);
  const shownInNewYork = Date.parse(`${date}T00:00:00Z`) / 1000 + minutes * 60 + (asUtc % 60);
  return asUtc + (asUtc - shownInNewYork);
}

export function createTwelveDataCandleSource(
  apiKey: string,
  fetchJson: (url: string) => Promise<unknown> = defaultFetchJson,
): CandleSource {
  return {
    id: 'twelvedata',
    async fetchCandles(ticker, interval) {
      // The SEC list, and so this app, writes BRK-B for what is BRK.B elsewhere.
      const symbol = encodeURIComponent(ticker.replace('-', '.'));
      const answer = answerSchema.parse(await fetchJson('https://api.twelvedata.com/time_series'
        + `?symbol=${symbol}&interval=${INTERVAL[interval]}&outputsize=5000&adjust=splits`
        + `&timezone=America/New_York&apikey=${encodeURIComponent(apiKey)}`));
      if (answer.status === 'error') {
        if (answer.code === 400 || answer.code === 404) return null;
        throw new Error(`Twelve Data answered ${answer.code}`);
      }
      // Yahoo's hours start at 09:30. Bars on another grid must not replace them.
      if (interval === '1h' && answer.values.some(({ datetime }) => datetime.slice(14, 16) === '00')) {
        throw new Error('Twelve Data answered hourly bars that start on the hour');
      }
      return answer.values.reverse().map(({ datetime, open, high, low, close, volume }) =>
        ({ t: unixSeconds(datetime), o: open, h: high, l: low, c: close, v: volume }));
    },
  };
}
