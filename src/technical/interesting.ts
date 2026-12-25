import type { SetupChart } from './setups';
import type { CandleSourceId } from './types';

/** oldPricesT: the last bar of prices that could not be updated, otherwise null. */
export interface InterestingStock extends SetupChart { ticker: string; name: string; oldPricesT: number | null; }

export interface InterestingCharts {
  stocks: InterestingStock[];
  scanned: number;                                // stocks with prices, whether anything stands out in them or not
  failed: string[];                               // tickers without prices
  sources: CandleSourceId[];
  asOf: { t: number; complete: boolean } | null;  // the newest bar, null without any prices
}
