import daily from '@/fixtures/twelvedata/time_series-1day.sample.json';
import { createTwelveDataCandleSource } from './index';

const source = (body: unknown) => createTwelveDataCandleSource('SECRET', async () => body);
const bar = (datetime: string) => ({ datetime, open: '10', high: '11', low: '9', close: '10.5', volume: '100' });
const series = (...datetimes: string[]) => ({ status: 'ok', values: datetimes.map(bar) });

afterEach(() => vi.unstubAllGlobals());

test('daily bars come oldest first, as numbers', async () => {
  const candles = (await source(daily).fetchCandles('AAPL', '1d'))!;
  expect(candles.map((c) => c.t)).toEqual([22, 23, 24].map((d) => Date.UTC(2026, 11, d) / 1000));
  expect(candles[0]).toEqual({ t: Date.UTC(2026, 11, 22) / 1000, o: 345.029999, h: 345.62, l: 340.72, c: 341.54001, v: 32541400 });
});

test('intraday times are New York wall time, in winter and in summer', async () => {
  const candles = await source(series('2026-12-24 12:55:00', '2026-07-01 09:30:00')).fetchCandles('AAPL', '5m');
  expect(candles!.map((c) => c.t)).toEqual([Date.UTC(2026, 6, 1, 13, 30) / 1000, Date.UTC(2026, 11, 24, 17, 55) / 1000]);
});

test('hourly bars must start at half past, like those of Yahoo', async () => {
  expect(await source(series('2026-12-23 10:30:00', '2026-12-23 09:30:00')).fetchCandles('AAPL', '1h')).toHaveLength(2);
  await expect(source(series('2026-12-23 11:00:00', '2026-12-23 10:00:00')).fetchCandles('AAPL', '1h')).rejects.toThrow('on the hour');
});

test('an unknown symbol is null', async () => {
  expect(await source({ status: 'error', code: 404, message: 'no' }).fetchCandles('ZZZZ', '1d')).toBeNull();
  expect(await source({ status: 'error', code: 400, message: 'no' }).fetchCandles('ZZZZ', '1d')).toBeNull();
});

test('other errors and other shapes are failures, and never show the key', async () => {
  const limit = source({ status: 'error', code: 429, message: 'limit reached for SECRET' }).fetchCandles('AAPL', '1d');
  await expect(limit).rejects.toThrow(/^Twelve Data answered 429$/);
  await expect(source({ status: 'ok', values: [{ ...bar('2026-12-24'), close: '' }] }).fetchCandles('AAPL', '1d')).rejects.toThrow();
  await expect(source({}).fetchCandles('AAPL', '1d')).rejects.toThrow();
});

test('asks for the right interval', async () => {
  const fetchJson = vi.fn(async () => daily);
  await createTwelveDataCandleSource('KEY', fetchJson).fetchCandles('AAPL', '1d');
  await createTwelveDataCandleSource('KEY', fetchJson).fetchCandles('AAPL', '5m');
  const url = (interval: string) => 'https://api.twelvedata.com/time_series'
    + `?symbol=AAPL&interval=${interval}&outputsize=5000&adjust=splits&timezone=America/New_York&apikey=KEY`;
  expect(fetchJson.mock.calls).toEqual([[url('1day')], [url('5min')]]);
});

test('an HTTP error names the service and not the URL; a 404 is an unknown symbol', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 500 }));
  await expect(createTwelveDataCandleSource('SECRET').fetchCandles('AAPL', '1d')).rejects.toThrow(/^Twelve Data answered 500$/);
  vi.stubGlobal('fetch', async () => Response.json({ status: 'error', code: 404 }, { status: 404 }));
  expect(await createTwelveDataCandleSource('SECRET').fetchCandles('ZZZZ', '1d')).toBeNull();
});

test('a share class is asked for with a dot', async () => {
  const fetchJson = vi.fn(async (url: string) => (url ? daily : null));
  await createTwelveDataCandleSource('KEY', fetchJson).fetchCandles('BRK-B', '1d');
  expect(fetchJson.mock.calls[0][0]).toContain('symbol=BRK.B&');
});
