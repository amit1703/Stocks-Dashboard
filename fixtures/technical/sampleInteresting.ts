import { loadSamplePage, type SAMPLE_TICKERS } from '@/fixtures';
import { companyName } from '@/src/companies/names';
import { assessStrength } from '@/src/strength/strength';
import type { InterestingCharts, InterestingStock } from '@/src/technical/interesting';
import { findSetup } from '@/src/technical/setups';
import { DEFAULT_SETTINGS, type Candle } from '@/src/technical/types';
import { syntheticDaily } from './synthetic';

const DAYS = 600;

/** The sample watchlist. */
const OWN = new Set(['NVDA', 'NBIS']);

/** The same candles upside down, so that a breakout becomes a breakdown. */
const flip = (candles: Candle[]): Candle[] => candles.map(({ t, o, h, l, c, v }) => ({ t, o: 2e4 / o, h: 2e4 / l, l: 2e4 / h, c: 2e4 / c, v }));

/** The same candles on a steady rise, which adds up to a third in three months. */
const lift = (candles: Candle[]): Candle[] => candles.map(({ t, o, h, l, c, v }, i) => {
  const by = 1.004 ** (i - DAYS);
  return { t, o: o * by, h: h * by, l: l * by, c: c * by, v };
});

/** Invented candles, with seeds that give a stock in every group but one, because there are fewer tickers than groups. */
const CANDLES: Record<typeof SAMPLE_TICKERS[number], () => Candle[]> = {
  NVDA: () => syntheticDaily(DAYS, 161),
  MSFT: () => syntheticDaily(DAYS, 45),
  AMD: () => lift(syntheticDaily(DAYS, 2)),
  SNOW: () => flip(syntheticDaily(DAYS, 338)),
  NBIS: () => syntheticDaily(DAYS, 211),
  TSM: () => syntheticDaily(DAYS, 3).map((bar, i) => (i === DAYS - 1 ? { ...bar, v: 3e6 } : bar)),
};

/** The real rules on invented prices. */
export function sampleInteresting(): InterestingCharts {
  const stocks = Object.entries(CANDLES).flatMap(([ticker, candles]): InterestingStock[] => {
    const setup = findSetup(candles(), { settings: DEFAULT_SETTINGS, marks: [], complete: true });
    const page = loadSamplePage(ticker)!;
    const strong = assessStrength(page, new Date(page.fetchedAt))?.obstacles.length === 0;
    return setup ? [{ ticker, name: companyName(ticker, page.company.name), ...setup, oldPricesT: null, own: OWN.has(ticker), strong }] : [];
  });
  return {
    stocks, ownScanned: OWN.size, scanned: Object.keys(CANDLES).length, failed: [], waiting: 0, strongChecked: Object.keys(CANDLES).length, strongWaiting: false, sources: ['sample'],
    asOf: { t: Date.UTC(2026, 11, 24) / 1000, complete: true },
  };
}
