import type { SetupChart } from './setups';
import type { CandleSourceId } from './types';

/** oldPricesT: the last bar of prices that could not be updated, or that are behind those of the other stocks; otherwise null.
 *  own: it is in the watchlist. */
export interface InterestingStock extends SetupChart { ticker: string; name: string; oldPricesT: number | null; own: boolean; }

export interface InterestingCharts {
  stocks: InterestingStock[];
  ownScanned: number;                             // stocks of the watchlist with prices
  scanned: number;                                // all stocks with prices, whether anything stands out in them or not
  failed: string[];                               // tickers without prices
  waiting: number;                                // stocks whose prices are still being fetched; asking again shows more
  sources: CandleSourceId[];
  asOf: { t: number; complete: boolean } | null;  // the newest bar, null without any prices
}
