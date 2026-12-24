import daily from '@/fixtures/yahoo/chart-1d.sample.json';
import fiveMinutes from '@/fixtures/yahoo/chart-5m.sample.json';
import unknown from '@/fixtures/yahoo/chart-unknown.sample.json';
import { createYahooCandleSource, fetchYahooJson } from './index';

const day = (d: number) => Date.UTC(2026, 11, d) / 1000;
const source = (body: unknown) => createYahooCandleSource(async () => body);

/** An intraday answer with one bar per timestamp, all at the same price. */
function intraday(granularity: string, timestamps: number[]) {
  const column = (value: number) => timestamps.map(() => value);
  const quote = { open: column(10), high: column(11), low: column(9), close: column(10), volume: column(100) };
  return { chart: { result: [{ meta: { dataGranularity: granularity }, timestamp: timestamps, indicators: { quote: [quote] } }], error: null } };
}

afterEach(() => vi.unstubAllGlobals());

test('daily bars are dated by their New York session', async () => {
  const candles = (await source(daily).fetchCandles('NVDA', '1d'))!;
  expect(candles.map((c) => c.t)).toEqual([18, 21, 22, 23, 24].map(day));
  expect(candles[0].o).toBeCloseTo(137.69, 2);
  expect(candles[0].h).toBeCloseTo(141.72, 2);
  expect(candles[0].l).toBeCloseTo(134.57, 2);
  expect(candles[0].c).toBeCloseTo(141.22, 2);
  expect(candles[0].v).toBe(380771500);
});

test('5-minute bars keep their real start', async () => {
  const candles = (await source(fiveMinutes).fetchCandles('NVDA', '5m'))!;
  expect(candles.map((c) => c.t)).toEqual([1798122600, 1798122900, 1798123200, 1798123500]);
});

test('an unknown symbol is null, any other error is a failure', async () => {
  expect(await source(unknown).fetchCandles('ZZZZ', '1d')).toBeNull();
  expect(await source({ chart: { result: null, error: null } }).fetchCandles('ZZZZ', '1d')).toBeNull();
  await expect(source({ chart: { result: null, error: { code: 'Internal Server Error' } } }).fetchCandles('NVDA', '1d'))
    .rejects.toThrow('Yahoo Finance answered Internal Server Error');
});

test('a bar without a price is dropped, a missing volume is 0', async () => {
  const body = structuredClone(daily) as { chart: { result: { indicators: { quote: { close: (number | null)[]; volume: (number | null)[] }[] } }[] } };
  body.chart.result[0].indicators.quote[0].close[1] = null;
  body.chart.result[0].indicators.quote[0].volume[2] = null;
  const candles = (await source(body).fetchCandles('NVDA', '1d'))!;
  expect(candles.map((c) => c.t)).toEqual([18, 22, 23, 24].map(day));
  expect(candles[1].v).toBe(0);
});

test('two daily bars of the same date become one, the later', async () => {
  const body = structuredClone(daily);
  body.chart.result[0].timestamp[3] = body.chart.result[0].timestamp[4] - 60;
  const candles = (await source(body).fetchCandles('NVDA', '1d'))!;
  expect(candles.map((c) => c.t)).toEqual([18, 21, 22, 24].map(day));
  expect(candles[3].c).toBeCloseTo(141.83, 2);
});

test('intraday bars that do not start on the session grid are dropped', async () => {
  const at = (h: number, m: number, s = 0) => Date.UTC(2026, 11, 23, h, m, s) / 1000;
  const hourly = intraday('1h', [at(14, 30), at(15, 30), at(15, 47, 12), at(20, 30), at(21, 0)]);
  expect((await source(hourly).fetchCandles('NVDA', '1h'))!.map((c) => c.t)).toEqual([at(14, 30), at(15, 30), at(20, 30)]);
  const fine = intraday('5m', [at(20, 55), at(21, 0)]);
  expect((await source(fine).fetchCandles('NVDA', '5m'))!.map((c) => c.t)).toEqual([at(20, 55)]);
});

test('an answer of another shape or granularity is a failure', async () => {
  const monthly = structuredClone(daily);
  monthly.chart.result[0].meta.dataGranularity = '1mo';
  await expect(source(monthly).fetchCandles('NVDA', '1d')).rejects.toThrow('1mo');
  const uneven = structuredClone(daily);
  uneven.chart.result[0].indicators.quote[0].close.pop();
  await expect(source(uneven).fetchCandles('NVDA', '1d')).rejects.toThrow();
  await expect(source('<html>').fetchCandles('NVDA', '1d')).rejects.toThrow();
  await expect(source({ chart: { result: [{ meta: { dataGranularity: '1d' }, indicators: { quote: [{}] } }], error: null } })
    .fetchCandles('NVDA', '1d')).rejects.toThrow();
});

test('asks for the right range of each interval', async () => {
  const fetchJson = vi.fn(async () => unknown);
  const yahoo = createYahooCandleSource(fetchJson);
  await yahoo.fetchCandles('NVDA', '1d');
  await yahoo.fetchCandles('NVDA', '1h');
  await yahoo.fetchCandles('NVDA', '5m');
  const base = 'https://query1.finance.yahoo.com/v8/finance/chart/NVDA';
  expect(fetchJson.mock.calls).toEqual([
    [`${base}?range=10y&interval=1d&events=splits`],
    [`${base}?range=730d&interval=1h&includePrePost=false`],
    [`${base}?range=60d&interval=5m&includePrePost=false`],
  ]);
});

test('fetchYahooJson reads a 404 and throws on any other error status', async () => {
  const fetchMock = vi.fn(async () => Response.json(unknown, { status: 404 }));
  vi.stubGlobal('fetch', fetchMock);
  expect(await fetchYahooJson('https://example.test')).toEqual(unknown);
  expect(fetchMock).toHaveBeenCalledWith('https://example.test',
    expect.objectContaining({ headers: { 'User-Agent': 'Mozilla/5.0' } }));
  vi.stubGlobal('fetch', async () => new Response('Too Many Requests', { status: 429 }));
  await expect(fetchYahooJson('https://example.test')).rejects.toThrow('Yahoo Finance answered 429');
});

test('hourly bars may be labelled 60m', async () => {
  expect(await source(intraday('60m', [1798122600])).fetchCandles('NVDA', '1h')).toHaveLength(1);
});
