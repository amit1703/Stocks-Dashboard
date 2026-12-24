import type { CandleSource } from '@/src/technical/types';

const FAILED_STOCKS = 2;
const PAUSE = 60 * 1000;

/**
 * A source that fails for two stocks in a row is not asked again for a minute. Each attempt can take 10 seconds to time
 * out, and a watchlist would otherwise wait that long for every stock in it. One stock alone may just have odd data.
 */
export function pausing(source: CandleSource, now: () => Date): CandleSource {
  const failed = new Set<string>();
  let until = 0;
  return {
    id: source.id,
    async fetchCandles(ticker, interval) {
      if (now().getTime() < until) throw new Error(`${source.id} failed a moment ago and is not asked again yet`);
      try {
        const candles = await source.fetchCandles(ticker, interval);
        failed.clear();
        return candles;
      } catch (error) {
        failed.add(ticker);
        if (failed.size >= FAILED_STOCKS) until = now().getTime() + PAUSE;
        throw error;
      }
    },
  };
}
