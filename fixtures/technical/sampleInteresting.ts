import { loadSamplePage, type SAMPLE_TICKERS } from '@/fixtures';
import { companyName } from '@/src/companies/names';
import type { InterestingCharts, InterestingStock } from '@/src/technical/interesting';
import { findSetup } from '@/src/technical/setups';
import { DEFAULT_SETTINGS, type Candle } from '@/src/technical/types';
import { syntheticDaily } from './synthetic';

const DAYS = 600;

/** The same candles upside down, so that a breakout becomes a breakdown. */
const flip = (candles: Candle[]): Candle[] => candles.map(({ t, o, h, l, c, v }) => ({ t, o: 2e4 / o, h: 2e4 / l, l: 2e4 / h, c: 2e4 / c, v }));

/** Invented candles, with seeds that give at least one stock in every group. */
const CANDLES: Record<typeof SAMPLE_TICKERS[number], () => Candle[]> = {
  NVDA: () => syntheticDaily(DAYS, 2),
  MSFT: () => syntheticDaily(DAYS, 1),
  AMD: () => syntheticDaily(DAYS, 16),
  SNOW: () => flip(syntheticDaily(DAYS, 2)),
  NBIS: () => syntheticDaily(DAYS, 14),
  TSM: () => syntheticDaily(DAYS, 5).map((bar, i) => (i === DAYS - 1 ? { ...bar, v: 3e6 } : bar)),
};

/** The real rules on invented prices. */
export function sampleInteresting(): InterestingCharts {
  const stocks = Object.entries(CANDLES).flatMap(([ticker, candles]): InterestingStock[] => {
    const setup = findSetup(candles(), { settings: DEFAULT_SETTINGS, marks: [], complete: true });
    return setup ? [{ ticker, name: companyName(ticker, loadSamplePage(ticker)!.company.name), ...setup, oldPricesT: null }] : [];
  });
  return {
    stocks, scanned: Object.keys(CANDLES).length, failed: [], sources: ['sample'],
    asOf: { t: Date.UTC(2026, 11, 24) / 1000, complete: true },
  };
}
