// @vitest-environment node
import { fromCloses } from '@/fixtures/technical/synthetic';
import { openDb } from '@/src/store/db';
import { DEFAULT_SETTINGS } from '@/src/technical/types';
import type { LiveDeps } from './live';
import { listMarket } from './market';
import { getTechnicalPage } from './technical';
import { addToWatchlist, listWatchlist, orderWatchlist, refreshWatchlist } from './watchlist';

const HOUR = 60 * 60 * 1000;
const RESULTS = ['2026-11-17', '2026-08-26', '2026-05-20', '2026-02-25'];

async function setup(more: Partial<LiveDeps> = {}) {
  let time = Date.parse('2026-12-24T22:00:00Z');   // after the close
  let close = 110;
  const fetchCandles = vi.fn(async (ticker: string) => (ticker === 'GONE' ? null : fromCloses([100, close])));
  const reportCalendar = vi.fn(async () => ({ AMD: '2027-02-02' }));
  const secFetch = vi.fn(async (url: string): Promise<unknown> => {
    if (url.endsWith('company_tickers.json')) {
      return { 0: { cik_str: 1045810, ticker: 'NVDA', title: 'NVIDIA CORP' }, 1: { cik_str: 2488, ticker: 'AMD', title: 'ADVANCED MICRO DEVICES INC' } };
    }
    const each = (value: string) => RESULTS.map(() => value);
    return { sic: '3674', filings: { recent: {
      form: each('8-K'), items: each('2.02,9.01'), accessionNumber: each('1'), primaryDocument: each('a'),
      acceptanceDateTime: RESULTS.map((day) => `${day}T21:20:00.000Z`),
    } } };
  });
  const deps: LiveDeps = {
    db: openDb(':memory:'), fetchSecJson: secFetch, hasSecContact: true, manual: { id: 'manual', fetchFacts: async () => [] },
    alphaVantage: null, askAlphaVantage: null, fetchSecText: async () => '', reportCalendar, candleSources: [{ id: 'yahoo', fetchCandles }], now: () => new Date(time), ...more,
  };
  for (const ticker of ['NVDA', 'AMD']) await addToWatchlist(ticker, deps);
  return { deps, fetchCandles, reportCalendar, secFetch, wait: (ms: number) => { time += ms; }, setClose: (value: number) => { close = value; } };
}
beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

test('a refresh brings the price, its change and line, and the next report of every company', async () => {
  const { deps } = await setup();
  const [nvda, amd] = await refreshWatchlist(deps);
  expect(nvda).toMatchObject({
    ticker: 'NVDA', name: 'NVIDIA', priceTrend: [100, 110],
    price: { value: 110, change: expect.closeTo(0.1), asOf: '2026-12-24T00:00:00.000Z', source: 'yahoo' },
    nextReport: { date: '2027-02-24', estimated: true },   // not in the calendar, so a year after the last one
  });
  expect(amd.nextReport).toEqual({ date: '2027-02-02', estimated: false });
});

test('the price is the one of the technical chart, and both share one request', async () => {
  const { deps, fetchCandles } = await setup();
  const [nvda] = await refreshWatchlist(deps);
  const chart = await getTechnicalPage('NVDA', '1d', DEFAULT_SETTINGS, deps);
  expect(chart.readout.close).toBe(nvda.price!.value);
  expect(fetchCandles.mock.calls.filter(([ticker]) => ticker === 'NVDA')).toHaveLength(1);
});

test('opening the list again soon asks for nothing, and later for prices, but the calendar only once a day', async () => {
  const { deps, fetchCandles, reportCalendar, secFetch, wait, setClose } = await setup();
  await refreshWatchlist(deps);
  const secCalls = secFetch.mock.calls.length;
  await refreshWatchlist(deps);
  expect(fetchCandles).toHaveBeenCalledTimes(2);
  expect(secFetch).toHaveBeenCalledTimes(secCalls);
  wait(13 * HOUR);
  setClose(120);
  expect((await refreshWatchlist(deps))[0].price!.value).toBe(120);
  expect(fetchCandles).toHaveBeenCalledTimes(4);
  expect(reportCalendar).toHaveBeenCalledTimes(1);
});

test('the stored list shows the last prices and fetches nothing', async () => {
  const { deps, fetchCandles, reportCalendar, secFetch } = await setup();
  expect((await listWatchlist(deps))[0]).toMatchObject({ price: null, priceTrend: [], nextReport: null });
  for (const fetcher of [fetchCandles, reportCalendar, secFetch]) expect(fetcher).not.toHaveBeenCalled();
  await refreshWatchlist(deps);
  expect((await listWatchlist(deps))[0].price!.value).toBe(110);
});

test('without the price source, the SEC and the calendar, the stored figures stay', async () => {
  const { deps, wait } = await setup();
  await refreshWatchlist(deps);
  wait(30 * HOUR);
  const down = async () => { throw new Error('down'); };
  const [nvda, amd] = await refreshWatchlist({ ...deps, fetchSecJson: down, reportCalendar: down, candleSources: [{ id: 'yahoo', fetchCandles: down }] });
  expect(nvda).toMatchObject({ price: { value: 110 }, nextReport: { date: '2027-02-24' } });
  expect(amd.nextReport).toEqual({ date: '2027-02-02', estimated: false });
});

test('a calendar that failed is not asked again for six hours', async () => {
  const reportCalendar = vi.fn(async () => { throw new Error('quota'); });
  const { deps, wait } = await setup({ reportCalendar });
  await refreshWatchlist(deps);
  await refreshWatchlist(deps);
  expect(reportCalendar).toHaveBeenCalledTimes(1);
  wait(7 * HOUR);
  await refreshWatchlist(deps);
  expect(reportCalendar).toHaveBeenCalledTimes(2);
});

test('a report day that passed is not shown', async () => {
  const { deps, wait } = await setup();
  await refreshWatchlist(deps);
  wait(41 * 24 * HOUR);   // February 3
  const [, amd] = await listWatchlist(deps);
  expect(amd.nextReport).toEqual({ date: '2027-02-24', estimated: true });
});

test('a symbol that the price source does not know stays without a price', async () => {
  const { deps } = await setup();
  await addToWatchlist('GONE', deps);
  expect((await refreshWatchlist(deps)).at(-1)).toMatchObject({ ticker: 'GONE', name: 'GONE', price: null, nextReport: null });
});

test('the list keeps the order it was given, and what is not mentioned follows', async () => {
  const { deps } = await setup();
  await addToWatchlist('TSM', deps);
  await orderWatchlist(['tsm', 'ZZZZ', 'NVDA'], deps);
  expect((await listWatchlist(deps)).map((item) => item.ticker)).toEqual(['TSM', 'NVDA', 'AMD']);
});

test('the market is the two indexes, and one that cannot be loaded is left out', async () => {
  const fetchCandles = vi.fn(async (ticker: string) => {
    if (ticker === '^IXIC') throw new Error('down');
    return fromCloses([7000, 7070]);
  });
  const { deps } = await setup({ candleSources: [{ id: 'yahoo', fetchCandles }] });
  expect(await listMarket(deps)).toEqual([{ id: 'sp500', value: 7070, change: expect.closeTo(0.01), asOf: '2026-12-24T00:00:00.000Z', trend: expect.arrayContaining([7070]) }]);
});
