import { sampleCandles } from '@/fixtures/technical/sampleCandles';
import type { MarketIndex, MarketMood } from '@/src/contract/types';
import { isFixtureMode, liveDeps, type LiveDeps } from './live';
import { candlesOf, quoteOf, YEAR_BARS } from './prices';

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

/** Cboe's VIX, against its own last year and not against fixed limits. */
async function loadVix(deps?: LiveDeps): Promise<MarketMood['vix']> {
  try {
    const stored = !deps && isFixtureMode() ? sampleCandles('^VIX') : await candlesOf(deps ?? liveDeps(), '^VIX', '1d');
    if (!stored) return null;
    const { value, asOf } = quoteOf(stored);
    const before = stored.candles.slice(-YEAR_BARS - 1, -1);
    return before.length === 0 ? null : { value, asOf, yearShare: before.filter(({ c }) => c < value).length / before.length };
  } catch (error) {
    console.warn('No price for the VIX:', error);
    return null;
  }
}

/** The state of the whole market: how the indexes moved, and how afraid investors are. What has no price is left out. */
export async function loadMood(deps?: LiveDeps): Promise<MarketMood> {
  const [indexes, vix] = await Promise.all([listMarket(deps), loadVix(deps)]);
  return { indexes, vix };
}
