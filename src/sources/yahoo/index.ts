import { z } from 'zod';
import { isOnSessionGrid, newYorkTime } from '@/src/technical/candles';
import type { Candle, CandleSource, FetchInterval } from '@/src/technical/types';

// Yahoo documents no API, so every answer is checked. range=max is never asked for: it answers monthly bars.
const QUERY: Record<FetchInterval, string> = {
  '1d': 'range=10y&interval=1d&events=splits',
  '1h': 'range=730d&interval=1h&includePrePost=false',
  '5m': 'range=60d&interval=5m&includePrePost=false',
};

const column = z.array(z.number().nullable());
const chartSchema = z.object({
  chart: z.object({
    result: z.array(z.object({
      meta: z.object({ dataGranularity: z.string() }),
      timestamp: z.array(z.number()),
      indicators: z.object({
        quote: z.array(z.object({ open: column, high: column, low: column, close: column, volume: column })).min(1),
      }),
    })).min(1).nullable(),
    error: z.object({ code: z.string() }).nullish(),
  }),
});

/** A 404 is returned, not thrown: its body says that the symbol is unknown. */
export async function fetchYahooJson(url: string): Promise<unknown> {
  const response = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(10_000) });
  if (!response.ok && response.status !== 404) throw new Error(`Yahoo Finance answered ${response.status}`);
  return response.json();
}

const sessionDate = (t: number) => Date.parse(`${newYorkTime(t).date}T00:00:00Z`) / 1000;

function parseCandles(body: unknown, interval: FetchInterval): Candle[] | null {
  const { result, error } = chartSchema.parse(body).chart;
  if (error && error.code !== 'Not Found') throw new Error(`Yahoo Finance answered ${error.code}`);
  if (error || !result) return null;

  const { meta, timestamp, indicators: { quote: [quote] } } = result[0];
  // An hour has two names at Yahoo.
  if (meta.dataGranularity !== interval && !(interval === '1h' && meta.dataGranularity === '60m')) {
    throw new Error(`Yahoo Finance answered ${meta.dataGranularity} bars instead of ${interval}`);
  }
  if (Object.values(quote).some((values) => values.length !== timestamp.length)) {
    throw new Error('Yahoo Finance answered columns of different lengths');
  }

  const candles: Candle[] = [];
  timestamp.forEach((at, i) => {
    const [o, h, l, c] = [quote.open[i], quote.high[i], quote.low[i], quote.close[i]];
    if (o === null || h === null || l === null || c === null) return;
    // The latest price can come as an extra bar of its own, at the time of the trade. The chart needs one bar per slot.
    if (interval !== '1d' && !isOnSessionGrid(at, interval === '1h' ? 60 : 5)) return;
    const t = interval === '1d' ? sessionDate(at) : at;
    if (candles.at(-1)?.t === t) candles.pop();
    candles.push({ t, o, h, l, c, v: quote.volume[i] ?? 0 });
  });
  return candles;
}

export function createYahooCandleSource(fetchJson: (url: string) => Promise<unknown> = fetchYahooJson): CandleSource {
  return {
    id: 'yahoo',
    async fetchCandles(ticker, interval) {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?${QUERY[interval]}`;
      return parseCandles(await fetchJson(url), interval);
    },
  };
}
