import { SETUP_GROUPS, type SetupChart } from './setups';
import type { CandleSourceId } from './types';

/** oldPricesT: the last bar of prices that could not be updated, or that are behind those of the other stocks; otherwise null.
 *  own: it is in the watchlist. strong: it is on the list of strong companies of the Fundamentals screen, by its stored reports. */
export interface InterestingStock extends SetupChart { ticker: string; name: string; oldPricesT: number | null; own: boolean; strong: boolean; }

export interface InterestingCharts {
  stocks: InterestingStock[];
  ownScanned: number;                             // stocks of the watchlist with prices
  scanned: number;                                // all stocks with prices, whether anything stands out in them or not
  failed: string[];                               // tickers without prices
  waiting: number;                                // stocks whose prices are still being fetched; asking again shows more
  strongChecked: number;                          // companies of the list of strong companies whose reports were read
  strongWaiting: boolean;                         // some reports were never read, and are being fetched; asking again can mark more as strong
  sources: CandleSourceId[];
  asOf: { t: number; complete: boolean } | null;  // the newest bar, null without any prices
}

/** Those of the watchlist, then the other strong companies, then the rest, and in each part breakouts, then those close to one, and so on. */
export const inSetupOrder = (stocks: InterestingStock[]): InterestingStock[] => {
  const part = ({ own, strong }: InterestingStock) => (own ? 0 : strong ? 1 : 2);
  return [...stocks].sort((a, b) => part(a) - part(b) || SETUP_GROUPS.indexOf(a.group) - SETUP_GROUPS.indexOf(b.group));
};
