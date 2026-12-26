// @vitest-environment node
import { fromCloses, syntheticDaily } from '@/fixtures/technical/synthetic';
import { loadSamplePage } from '@/fixtures';
import { putCached } from '@/src/store/cache';
import { openDb } from '@/src/store/db';
import { addTicker } from '@/src/store/watchlist';
import { BIG_STOCKS } from '@/src/technical/bigStocks';
import { interestingChartsSchema, technicalPageDataSchema } from '@/src/technical/schema';
import { DEFAULT_SETTINGS, type Candle } from '@/src/technical/types';
import { listInterestingCharts } from './interesting';
import type { LiveDeps } from './live';
import { addMark, getTechnicalPage } from './technical';

const MINUTE = 60_000;
const COUNT = BIG_STOCKS.length;
const quiet = fromCloses(Array(300).fill(100));
const DAILY = syntheticDaily(300);
/** The same days, with a last one that has three times the volume. */
const LOUD = DAILY.map((bar, i) => (i === DAILY.length - 1 ? { ...bar, v: 3e6 } : bar));
const down = new Error('down');

function setup(answer: (ticker: string) => Candle[] | null | Promise<Candle[]>, start = '2026-12-24T22:00:00Z') {
  let time = Date.parse(start);
  let fetchFrom = answer;
  const fetchCandles = vi.fn(async (ticker: string) => fetchFrom(ticker));
  const second = vi.fn(async () => quiet);
  const deps: LiveDeps = {
    db: openDb(':memory:'), hasSecContact: false, manual: { id: 'manual', fetchFacts: async () => [] }, alphaVantage: null, askAlphaVantage: null, fetchSecText: async () => '', reportCalendar: null,
    fetchSecJson: async () => { throw down; },
    candleSources: [{ id: 'yahoo', fetchCandles }, { id: 'twelvedata', fetchCandles: second }], now: () => new Date(time),
  };
  const list = async (options?: { storedOnly: boolean }) => interestingChartsSchema.parse(await listInterestingCharts(DEFAULT_SETTINGS, deps, options));
  return { deps, list, fetchCandles, second, wait: (ms: number) => { time += ms; }, become: (next: typeof answer) => { fetchFrom = next; } };
}
beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

test('the stocks that stand out are kept, and the ones without prices are named, without asking the second source', async () => {
  const { list, second } = setup((ticker) => {
    if (ticker === 'AMD') throw down;
    return ticker === 'NVDA' ? LOUD : ticker === 'V' ? null : quiet;
  });
  const found = await list();
  expect(found).toMatchObject({ scanned: COUNT - 2, failed: ['AMD', 'V'], waiting: 0, sources: ['yahoo'], asOf: { t: DAILY.at(-1)!.t, complete: true } });
  expect(found.stocks).toEqual([expect.objectContaining({ ticker: 'NVDA', name: 'NVIDIA', close: DAILY.at(-1)!.c, oldPricesT: null })]);
  expect(found.stocks[0].events).toContainEqual({ kind: 'volume', ratio: expect.any(Number), movePct: expect.any(Number) });
  expect(second).not.toHaveBeenCalled();
});

test('the watchlist is scanned first by the same rules, and a stock that is also a big one only once', async () => {
  const { deps, list, fetchCandles } = setup((ticker) => (['NVDA', 'V', 'ZETA'].includes(ticker) ? LOUD : quiet));
  for (const ticker of ['ZETA', 'NVDA', 'RKT']) addTicker(deps.db, ticker);
  const { stocks, ownScanned, scanned } = await list();
  expect(stocks.map(({ ticker, own }) => [ticker, own])).toEqual([['ZETA', true], ['NVDA', true], ['V', false]]);
  expect([ownScanned, scanned]).toEqual([3, COUNT + 2]);
  expect(fetchCandles.mock.calls.slice(0, 3).map(([ticker]) => ticker)).toEqual(['ZETA', 'NVDA', 'RKT']);
  expect(fetchCandles).toHaveBeenCalledTimes(COUNT + 2);
});

test('a company with strong reports is marked, also when it is in the watchlist, and the SEC is not waited for', async () => {
  const { deps, list } = setup((ticker) => (['NVDA', 'MSFT', 'SNOW', 'V'].includes(ticker) ? LOUD : quiet));
  deps.hasSecContact = true;
  deps.fetchSecJson = () => new Promise(() => {});
  for (const ticker of ['NVDA', 'MSFT', 'SNOW']) putCached(deps.db, 'page', ticker, loadSamplePage(ticker), deps.now());
  addTicker(deps.db, 'NVDA');
  const { stocks, strongChecked, strongWaiting } = await list();
  expect(stocks.map(({ ticker, own, strong }) => [ticker, own, strong]).sort()).toEqual(
    [['MSFT', false, true], ['NVDA', true, true], ['SNOW', false, false], ['V', false, false]]);
  expect([strongChecked, strongWaiting]).toEqual([3, true]);
  expect((await list({ storedOnly: true })).strongWaiting).toBe(true);
});

test('from the stored prices alone the reports are not asked for either', async () => {
  const { deps, list } = setup(() => quiet);
  deps.hasSecContact = true;
  deps.fetchSecJson = vi.fn(deps.fetchSecJson);
  expect((await list({ storedOnly: true })).strongWaiting).toBe(true);
  expect(deps.fetchSecJson).not.toHaveBeenCalled();
});

test('a few stocks are asked for at a time, and none again within the hour', async () => {
  let running = 0;
  let most = 0;
  const { list, fetchCandles, wait } = setup(async () => {
    most = Math.max(most, running += 1);
    await new Promise((resolve) => { setTimeout(resolve, 1); });
    running -= 1;
    return quiet;
  }, '2026-12-24T15:00:00Z');   // in the session
  await list();
  wait(59 * MINUTE);
  await list();
  expect(fetchCandles).toHaveBeenCalledTimes(COUNT);
  expect(most).toBe(4);
  wait(2 * MINUTE);
  await list();
  expect(fetchCandles).toHaveBeenCalledTimes(2 * COUNT);
});

test('a slow source does not hold the answer: it has what there is, and says how many are on their way', async () => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const { list, fetchCandles } = setup(async (ticker) => {
    if (ticker === BIG_STOCKS[0].ticker) return LOUD;
    await gate;
    return quiet;
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  const first = list();
  await vi.advanceTimersByTimeAsync(1500);
  vi.useRealTimers();
  expect(await first).toMatchObject({ scanned: 1, waiting: COUNT - 1, stocks: [{ ticker: BIG_STOCKS[0].ticker }] });
  expect(await list({ storedOnly: true })).toMatchObject({ scanned: 1, waiting: COUNT - 1 });
  release();
  expect(await list()).toMatchObject({ scanned: COUNT, waiting: 0 });
  expect(fetchCandles).toHaveBeenCalledTimes(COUNT);
});

test('a source that is down is left alone after a few failures, for five minutes', async () => {
  const { list, fetchCandles, wait, become } = setup(() => { throw down; });
  expect(await list()).toMatchObject({ scanned: 0, waiting: 0, asOf: null, failed: { length: COUNT } });
  const asked = fetchCandles.mock.calls.length;
  expect(asked).toBeLessThan(15);
  await list();
  expect(fetchCandles).toHaveBeenCalledTimes(asked);
  wait(5 * MINUTE);
  become(() => quiet);
  expect(await list()).toMatchObject({ scanned: COUNT, failed: [] });
});

test('from the stored prices alone nothing is fetched', async () => {
  const { list, fetchCandles } = setup(() => quiet);
  expect(await list({ storedOnly: true })).toMatchObject({ scanned: 0, waiting: COUNT, failed: [], asOf: null });
  expect(fetchCandles).not.toHaveBeenCalled();
  await list();
  expect(await list({ storedOnly: true })).toMatchObject({ scanned: COUNT, waiting: 0 });
});

test('prices that could not be updated carry their date', async () => {
  const { list, wait, become } = setup((ticker) => (ticker === 'NVDA' ? LOUD : quiet));
  await list();
  wait(13 * 60 * MINUTE);
  become(() => { throw down; });
  const { stocks, scanned, failed } = await list();
  expect(stocks).toEqual([expect.objectContaining({ ticker: 'NVDA', oldPricesT: DAILY.at(-1)!.t })]);
  expect([scanned, failed]).toEqual([COUNT, []]);
});

test('the lines that the owner added count at once', async () => {
  const { deps, list, fetchCandles } = setup(() => fromCloses([...Array(30).fill(100), 101]));
  expect((await list()).stocks).toEqual([]);
  await addMark('NVDA', 'level', 100.7, deps);
  expect((await list()).stocks).toEqual([expect.objectContaining({ ticker: 'NVDA', group: 'breakout' })]);
  expect(fetchCandles).toHaveBeenCalledTimes(COUNT);
});

test('the chart page of a stock names the same line and the same reason as the list', async () => {
  const closes = [...Array.from({ length: 161 }, (_, i) => 100 + 10 * Math.sin((2 * Math.PI * i) / 40)), 102, 104, 106, 108, 113];
  const { deps, list } = setup(() => fromCloses(closes));
  const { stocks: [{ ticker, group, events }] } = await list();
  const page = technicalPageDataSchema.parse(await getTechnicalPage(ticker, '1d', DEFAULT_SETTINGS, deps));
  expect(group).toBe('breakout');
  expect(page.setup).toEqual({ group, events });
});
