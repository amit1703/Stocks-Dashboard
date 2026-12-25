import { interestingChartsSchema, opinionSchema, technicalPageDataSchema } from '@/src/technical/schema';
import type { Timeframe } from '@/src/technical/types';
import { SETUP_GROUPS } from '@/src/technical/setups';
import { sampleInteresting } from './sampleInteresting';
import { sampleOpinion, samplePage } from './samplePage';
import { fromCloses, syntheticDaily } from './synthetic';

const TIMEFRAMES: Timeframe[] = ['1d', '4h', '1h'];
const newYork = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' });

describe('syntheticDaily', () => {
  const daily = syntheticDaily();

  test('has 2,600 weekday candles up to 2026-12-24, in order', () => {
    expect(daily).toHaveLength(2600);
    expect(daily.at(-1)!.t).toBe(Date.UTC(2026, 11, 24) / 1000);
    expect(daily.every((c, i) => i === 0 || c.t > daily[i - 1].t)).toBe(true);
    expect(daily.some((c) => [0, 6].includes(new Date(c.t * 1000).getUTCDay()))).toBe(false);
  });

  test('keeps the open and close between the low and the high', () => {
    expect(daily.every((c) => c.l <= Math.min(c.o, c.c) && c.h >= Math.max(c.o, c.c))).toBe(true);
  });

  test('is the same for the same seed only', () => {
    expect(syntheticDaily().at(-1)!.c).toBe(daily.at(-1)!.c);
    expect(syntheticDaily(2600, 8).at(-1)!.c).not.toBe(daily.at(-1)!.c);
  });
});

test('fromCloses gives one weekday candle per close', () => {
  const candles = fromCloses([10, 11, 12], 1);
  expect(candles.map((c) => c.t)).toEqual([22, 23, 24].map((day) => Date.UTC(2026, 11, day) / 1000));
  expect(candles[1]).toMatchObject({ o: 11, h: 12, l: 10, c: 11, v: 1000 });
});

describe('samplePage', () => {
  test.each(TIMEFRAMES)('%s satisfies the contract', (timeframe) => {
    const page = samplePage('nvda', timeframe);
    expect(technicalPageDataSchema.parse(page)).toEqual(page);
    expect(page).toMatchObject({ ticker: 'NVDA', name: 'NVIDIA Corp', timeframe, source: 'sample' });
    expect(page.candles.every((c) => c.l <= Math.min(c.o, c.c) && c.h >= Math.max(c.o, c.c))).toBe(true);
  });

  test('has the bars of each timeframe, at New York times', () => {
    const times = (timeframe: Timeframe, count: number) =>
      samplePage('NVDA', timeframe).candles.slice(-count).map((c) => newYork.format(new Date(c.t * 1000)));
    expect(samplePage('NVDA', '1d').candles).toHaveLength(1260);
    expect(samplePage('NVDA', '4h').candles).toHaveLength(60);
    expect(samplePage('NVDA', '1h').candles).toHaveLength(210);
    expect(times('4h', 2)).toEqual(['09:30', '13:30']);
    expect(times('1h', 7)).toEqual(['09:30', '10:30', '11:30', '12:30', '13:30', '14:30', '15:30']);
  });

  test('draws only what belongs to the timeframe', () => {
    const daily = samplePage('NVDA', '1d');
    expect(Object.keys(daily.lines).sort()).toEqual(['cci20', 'ema21', 'ema9', 'sma200d', 'sma200w', 'volumeAvg50']);
    expect(daily.levels.map((l) => l.kind).sort()).toEqual(['resistance', 'support']);
    expect(daily.trendLines).toHaveLength(1);
    expect(daily.channel).not.toBeNull();
    expect(daily.pivots.length).toBeGreaterThan(0);
    for (const p of daily.pivots) expect(syntheticDaily()[p.i].t).toBe(p.t);
    const hourly = samplePage('NVDA', '1h');
    expect(Object.keys(hourly.lines).sort()).toEqual(['cci20', 'ema21', 'ema9', 'volumeAvg50']);
    expect(hourly).toMatchObject({ trendLines: [], channel: null, pivots: [] });
    expect(hourly.levels).toEqual(daily.levels);
    expect(hourly.readout).toEqual(daily.readout);
  });
});

test('the sample opinion satisfies the contract, and so do the sample stocks, with one in every group', () => {
  expect(opinionSchema.parse(sampleOpinion)).toEqual(sampleOpinion);
  const found = sampleInteresting();
  expect(interestingChartsSchema.parse(found)).toEqual(found);
  expect(new Set(found.stocks.map((stock) => stock.group))).toEqual(new Set(SETUP_GROUPS.filter((group) => group !== 'nearSupport')));
});
