import { sampleCandles } from '@/fixtures/technical/sampleCandles';
import type { MarketIndex } from '@/src/contract/types';
import { isFixtureMode, liveDeps, type LiveDeps } from './live';
import { candlesOf, quoteOf } from './prices';

const INDEXES = [{ id: 'sp500', symbol: '^GSPC' }, { id: 'nasdaq', symbol: '^IXIC' }] as const;

/** The large indexes of the US market, from the source of all prices. One without a price is left out. */
export async function listMarket(deps?: LiveDeps): Promise<MarketIndex[]> {
  const isSample = !deps && isFixtureMode();
  const indexes = await Promise.all(INDEXES.map(async ({ id, symbol }): Promise<MarketIndex[]> => {
    try {
      const candles = isSample ? sampleCandles(symbol) : await candlesOf(deps ?? liveDeps(), symbol, '1d');
      if (!candles) return [];
      const { value, change, asOf, trend } = quoteOf(candles);
      return [{ id, value, change, asOf, trend }];
    } catch (error) {
      console.warn(`No price for the index ${symbol}:`, error);
      return [];
    }
  }));
  return indexes.flat();
}
