import type { CandleSource } from '@/src/technical/types';

const FAILURES = 2;
const PAUSE = 60 * 1000;

/**
 * A source that fails twice in a row is not asked again for a minute. Each attempt can take 10 seconds to time out, and
 * a watchlist would otherwise wait that long for every stock in it.
 */
export function pausing(source: CandleSource, now: () => Date): CandleSource {
  let failures = 0;
  let until = 0;
  return {
    id: source.id,
    async fetchCandles(ticker, interval) {
      if (now().getTime() < until) throw new Error(`${source.id} failed a moment ago and is not asked again yet`);
      try {
        const candles = await source.fetchCandles(ticker, interval);
        failures = 0;
        return candles;
      } catch (error) {
        failures += 1;
        if (failures >= FAILURES) until = now().getTime() + PAUSE;
        throw error;
      }
    },
  };
}
