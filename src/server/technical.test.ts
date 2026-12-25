// @vitest-environment node
import { fromCloses, syntheticDaily } from '@/fixtures/technical/synthetic';
import type { Generate } from '@/src/news/gemini';
import { openDb } from '@/src/store/db';
import { BIG_STOCKS } from '@/src/technical/bigStocks';
import { aggregateFourHour } from '@/src/technical/candles';
import { interestingChartsSchema, technicalPageDataSchema } from '@/src/technical/schema';
import { DEFAULT_SETTINGS, type Candle, type FetchInterval, type TechnicalPageData, type Timeframe } from '@/src/technical/types';
import { UpstreamUnavailableError, type LiveDeps } from './live';
import { NoGeminiKeyError } from './gemini';
import { addMark, getOpinion, getTechnicalPage, listEarnings, listInterestingCharts, listMarks, removeMark, TechnicalNotFoundError } from './technical';

const TICKERS = {
  0: { cik_str: 1045810, ticker: 'NVDA', title: 'NVIDIA CORP' },
  1: { cik_str: 1067983, ticker: 'BRK-B', title: 'BERKSHIRE HATHAWAY INC' },
};
const DAILY = syntheticDaily();
const MINUTE = 60_000;
type Answer = Candle[] | null | Error;

/** Bars of `minutes` for the last sessions of the daily candles, from 09:30 to 16:00 New York in winter. */
function intraday(sessions: number, minutes: number): Candle[] {
  return DAILY.slice(-sessions).flatMap((day) => Array.from({ length: Math.ceil(390 / minutes) }, (_, i) => {
    const c = day.o + (day.c - day.o) * (i / (390 / minutes)) + Math.sin(i * minutes);
    return { t: day.t + 14.5 * 3600 + i * minutes * 60, o: c, h: c + 0.3, l: c - 0.4, c, v: 1000 + ((i * minutes) % 70) };
  }));
}
const HOURLY = intraday(50, 60);

function setup(answers: Partial<Record<'1d' | '1h', Answer>> = {}) {
  let time = Date.parse('2026-12-24T22:00:00Z');   // after the close
  const all: Record<string, Answer> = { '1d': DAILY, '1h': HOURLY, ...answers };
  const fetchCandles = vi.fn(async (_ticker: string, interval: FetchInterval) => {
    const answer = all[interval];
    if (answer instanceof Error) throw answer;
    return answer;
  });
  const deps: LiveDeps = {
    db: openDb(':memory:'), hasSecContact: true, manual: { id: 'manual', fetchFacts: async () => [] }, alphaVantage: null, reportCalendar: null,
    fetchSecJson: async (url) => {
      if (url.endsWith('company_tickers.json')) return TICKERS;
      throw new Error(`Not expected: ${url}`);
    },
    candleSources: [{ id: 'yahoo', fetchCandles }], now: () => new Date(time),
  };
  const page = async (timeframe: Timeframe = '1d', settings = DEFAULT_SETTINGS) =>
    technicalPageDataSchema.parse(await getTechnicalPage('NVDA', timeframe, settings, deps));
  return { deps, page, answers: all, fetchCandles, at: (iso: string) => { time = Date.parse(iso); }, wait: (ms: number) => { time += ms; } };
}
const texts = (page: TechnicalPageData) => page.notices.map((n) => n.text);
const down = new Error('down');
beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => vi.restoreAllMocks());

test('the daily page', async () => {
  const page = await setup().page();
  expect(page).toMatchObject({ ticker: 'NVDA', name: 'NVIDIA', source: 'yahoo', notices: [], asOf: { t: DAILY.at(-1)!.t, complete: true } });
  expect(page.candles).toEqual(DAILY.slice(-1260));
  expect(Object.keys(page.lines).sort()).toEqual(['cci20', 'ema21', 'ema9', 'sma200d', 'sma200w', 'volumeAvg50']);
  for (const line of Object.values(page.lines)) expect(line.at(-1)!.v).not.toBeNull();
  expect(page.levels.length).toBeGreaterThan(0);
  expect(page.levels.length).toBeLessThanOrEqual(9);
  expect(page.anchoredVwaps).toEqual([]);   // only the owner starts one
  // Everything that is drawn stands on a candle of the page.
  const times = new Set(page.candles.map((c) => c.t));
  const ends = [...page.trendLines, ...(page.channel ? [page.channel] : [])].flatMap(({ from, to }) => [from.t, to.t]);
  for (const t of [...ends, ...page.pivots.map((p) => p.t)]) expect(times).toContain(t);
});

test('a stock with 547 days has no 200-week average, and the page says how many weeks there are', async () => {
  const page = await setup({ '1d': syntheticDaily(547) }).page();
  expect(page.lines.sma200w!.every((point) => point.v === null)).toBe(true);
  expect(page.readout.pctFrom.sma200w).toBeNull();
  expect(page.readout.trend.long).not.toBeNull();
  expect(texts(page)).toEqual([expect.stringMatching(/^The 200-week average needs 200 weeks of trading; this stock has 1\d\d\.$/)]);
});

test.each([1, 10, 30])('a stock with %i days still opens', async (days) => {
  const page = await setup({ '1d': syntheticDaily(days) }).page();
  expect(page).toMatchObject({ trendLines: [], channel: null });
  expect(page.candles).toHaveLength(days);
  expect(texts(page)).toHaveLength(2);
  if (days < 14) expect(page.levels).toEqual([]);
});

test('the 4-hour page joins the hourly candles', async () => {
  const page = await setup().page('4h');
  expect(page.candles).toEqual(aggregateFourHour(HOURLY));
  expect(page).toMatchObject({ trendLines: [], channel: null, pivots: [] });
  expect(page.levels.length).toBeGreaterThan(0);
});

test('the hourly page has its own averages, and none of the daily ones', async () => {
  const page = await setup().page('1h');
  expect(page.candles).toEqual(HOURLY);
  expect(Object.keys(page.lines).sort()).toEqual(['cci20', 'ema21', 'ema9', 'volumeAvg50']);
});

test('without hourly candles only the intraday pages fail', async () => {
  for (const answer of [down, null]) {
    const { page: open } = setup({ '1h': answer });
    await expect(open('1h')).rejects.toBeInstanceOf(UpstreamUnavailableError);
    await expect(open('4h')).rejects.toBeInstanceOf(UpstreamUnavailableError);
    expect((await open('1d')).candles).toHaveLength(1260);
  }
});

test('an anchor older than the hourly candles is left out there', async () => {
  const { deps, page } = setup();
  await addMark('NVDA', 'anchor', DAILY.at(-100)!.t, deps);
  await addMark('NVDA', 'anchor', DAILY.at(-20)!.t, deps);
  expect((await page()).anchoredVwaps).toHaveLength(2);
  const { anchoredVwaps } = await page('1h');
  expect(anchoredVwaps).toHaveLength(1);
  expect(anchoredVwaps[0].anchorT).toBe(DAILY.at(-20)!.t + 14.5 * 3600);
  expect(anchoredVwaps[0].points.findIndex((p) => p.v !== null)).toBe(HOURLY.findIndex((c) => c.t === anchoredVwaps[0].anchorT));
});

test('marks: an anchor, a level, and a hidden level', async () => {
  const { deps, page } = setup();
  const before = await page();
  const hidden = before.levels[0];
  const hour = HOURLY[HOURLY.length - 5].t;
  const anchor = await addMark('nvda', 'anchor', hour, deps);
  const level = await addMark('NVDA', 'level', 1.5, deps);
  const hide = await addMark('NVDA', 'hiddenLevel', hidden.price, deps);
  expect(await listMarks('NVDA', deps)).toEqual([anchor, level, hide]);

  const daily = await page();
  expect(daily.levels.map((l) => l.id)).not.toContain(hidden.id);
  expect(daily.hiddenLevels.map((l) => l.id)).toEqual([hidden.id]);
  expect(daily.levels.at(-1)).toMatchObject({ price: 1.5, origin: 'manual', kind: 'support', markId: level.id });
  const custom = (p: TechnicalPageData) => p.anchoredVwaps[0];
  expect(custom(daily)).toMatchObject({ anchorT: DAILY.at(-1)!.t, markId: anchor.id, last: expect.any(Number) });
  expect(custom(await page('1h')).anchorT).toBe(hour);
  expect(custom(await page('4h')).points.filter((p) => p.v !== null).length).toBeGreaterThan(0);

  await removeMark('NVDA', hide.id, deps);
  expect((await page()).levels.map((l) => l.id)).toContain(hidden.id);
});

test('BRK.B and BRK-B are one stock', async () => {
  const { deps, fetchCandles } = setup();
  expect((await getTechnicalPage('brk.b', '1d', DEFAULT_SETTINGS, deps)).ticker).toBe('BRK-B');
  expect(fetchCandles).toHaveBeenCalledWith('BRK-B', '1d');
  await addMark('BRK.B', 'level', 400, deps);
  expect(await listMarks('BRK-B', deps)).toHaveLength(1);
});

test('a ticker nobody knows is not found, and one the SEC does not list uses its ticker as a name', async () => {
  await expect(setup({ '1d': null }).page()).rejects.toBeInstanceOf(TechnicalNotFoundError);
  const { deps } = setup();
  expect((await getTechnicalPage('SPYX', '1d', DEFAULT_SETTINGS, deps)).name).toBe('SPYX');
  deps.db.exec('DELETE FROM tickers; DELETE FROM cache');
  deps.fetchSecJson = async () => { throw down; };
  expect(await getTechnicalPage('NVDA', '1d', DEFAULT_SETTINGS, deps)).toMatchObject({ name: 'NVIDIA', candles: { length: 1260 } });
});

test('old prices are shown with their date when no source answers, and without any the page is unavailable', async () => {
  const { page, answers, wait } = setup();
  await page();
  answers['1d'] = down;
  wait(13 * 60 * MINUTE);
  expect(texts(await page())).toEqual(['Prices could not be updated. Showing those of Dec 24, 2026.']);
  await expect(setup({ '1d': down }).page()).rejects.toMatchObject({ code: 'upstream_unavailable' });
});

test('during the session the last bar is not complete, and volume is that of the day before', async () => {
  const { page, at } = setup();
  at('2026-12-24T15:00:00Z');
  const { asOf, readout, lines, candles } = await page();
  expect(asOf.complete).toBe(false);
  expect(readout.relVolume).toBe(candles.at(-2)!.v / lines.volumeAvg50!.at(-2)!.v!);
});

test('fewer turning points count at a lower sensitivity', async () => {
  const { page } = setup();
  const count = async (pivotStrength: 3 | 8) => (await page('1d', { ...DEFAULT_SETTINGS, pivotStrength })).pivots.length;
  expect(await count(8)).toBeLessThan(await count(3));
});

test('two requests at the same time fetch once', async () => {
  const { page, fetchCandles } = setup();
  await Promise.all([page(), page()]);
  expect(fetchCandles).toHaveBeenCalledTimes(1);
});

/** The synthetic days, with a last one that has three times the volume. */
const LOUD = DAILY.map((bar, i) => (i === DAILY.length - 1 ? { ...bar, v: 3e6 } : bar));

test('the scan keeps the big stocks that stand out, and counts the ones without prices', async () => {
  const { deps } = setup();
  const quiet = fromCloses(Array(300).fill(100));
  deps.candleSources = [{ id: 'yahoo', fetchCandles: async (ticker) => {
    if (ticker === 'AMD') throw down;
    return ticker === 'NVDA' ? LOUD : quiet;
  } }];
  const found = interestingChartsSchema.parse(await listInterestingCharts(DEFAULT_SETTINGS, deps));
  expect(found).toMatchObject({ scanned: BIG_STOCKS.length - 1, failed: ['AMD'], sources: ['yahoo'], asOf: { t: DAILY.at(-1)!.t, complete: true } });
  expect(found.stocks).toEqual([expect.objectContaining({ ticker: 'NVDA', name: 'NVIDIA', close: DAILY.at(-1)!.c, oldPricesT: null })]);
  expect(found.stocks[0].events).toContainEqual({ kind: 'volume', ratio: expect.any(Number), movePct: expect.any(Number) });
});

test('the scan asks for a few stocks at a time, and for none again while its prices are fresh', async () => {
  const { deps } = setup();
  let running = 0;
  let most = 0;
  const fetchCandles = vi.fn(async () => {
    most = Math.max(most, running += 1);
    await new Promise((resolve) => { setTimeout(resolve, 1); });
    running -= 1;
    return DAILY.slice(-300);
  });
  deps.candleSources = [{ id: 'yahoo', fetchCandles }];
  await listInterestingCharts(DEFAULT_SETTINGS, deps);
  await listInterestingCharts(DEFAULT_SETTINGS, deps);
  expect(fetchCandles).toHaveBeenCalledTimes(BIG_STOCKS.length);
  expect(most).toBeLessThanOrEqual(4);
});

test('the scan uses the levels that the owner added', async () => {
  const { deps } = setup();
  const closes = [...Array(30).fill(100), 101];
  deps.candleSources = [{ id: 'yahoo', fetchCandles: async () => fromCloses(closes) }];
  await addMark('NVDA', 'level', 100.7, deps);
  const { stocks } = await listInterestingCharts(DEFAULT_SETTINGS, deps);
  const breaks = stocks.filter(({ events }) => events.some((e) => e.kind === 'break' && e.line.own));
  expect(breaks.map((stock) => stock.ticker)).toEqual(['NVDA']);
});

test('the chart page of a stock names the same line and the same reason as the list', async () => {
  const { deps } = setup();
  const closes = [...Array.from({ length: 161 }, (_, i) => 100 + 10 * Math.sin((2 * Math.PI * i) / 40)), 102, 104, 106, 108, 113];
  deps.candleSources = [{ id: 'yahoo', fetchCandles: async () => fromCloses(closes) }];
  const { stocks: [{ group, events }] } = await listInterestingCharts(DEFAULT_SETTINGS, deps);
  const page = technicalPageDataSchema.parse(await getTechnicalPage('NVDA', '1d', DEFAULT_SETTINGS, deps));
  expect(group).toBe('breakout');
  expect(page.setup).toEqual({ group, events });
});

test('a stock whose stored prices could not be updated says from when they are', async () => {
  const { deps, wait } = setup({ '1d': LOUD });
  await getTechnicalPage('NVDA', '1d', DEFAULT_SETTINGS, deps);
  wait(13 * 60 * MINUTE);
  deps.candleSources = [{ id: 'yahoo', fetchCandles: async () => { throw down; } }];
  const { stocks, failed } = await listInterestingCharts(DEFAULT_SETTINGS, deps);
  expect(stocks).toEqual([expect.objectContaining({ ticker: 'NVDA', oldPricesT: DAILY.at(-1)!.t })]);
  expect(failed).toHaveLength(BIG_STOCKS.length - 1);
});

test('an opinion is written once for a day and a language', async () => {
  const { deps: live } = setup();
  const text = 'A sentence.';
  const generate = vi.fn<Generate>(async () => ({ stance: 'neutral', summary: text, trend: text, momentum: text, volume: text, levels: text, watchFor: text }));
  const deps = { live, generate, model: 'test-model' };
  const [first, again] = await Promise.all([getOpinion('NVDA', 'en', deps), getOpinion('nvda', 'en', deps)]);
  expect(first).toMatchObject({ stance: 'neutral', model: 'test-model', lang: 'en', asOfT: DAILY.at(-1)!.t });
  expect(again).toEqual(first);
  expect(await getOpinion('NVDA', 'en', deps)).toEqual(first);
  expect(generate).toHaveBeenCalledTimes(1);
  generate.mockResolvedValue({ stance: 'neutral', summary: 'א.', trend: 'א.', momentum: 'א.', volume: 'א.', levels: 'א.', watchFor: 'א.' });
  await getOpinion('NVDA', 'he', deps);
  expect(generate).toHaveBeenCalledTimes(2);
  await expect(getOpinion('NVDA', 'en', { ...deps, generate: null })).rejects.toBeInstanceOf(NoGeminiKeyError);
});

test('a chart does not wait for an SEC that hangs', async () => {
  vi.useFakeTimers();
  try {
    const { deps } = setup();
    deps.fetchSecJson = () => new Promise(() => {});
    const opened = getTechnicalPage('NVDA', '1d', DEFAULT_SETTINGS, deps);
    await vi.advanceTimersByTimeAsync(10_000);
    const page = await Promise.race([opened, Promise.resolve().then(() => new Promise((r) => { setTimeout(r, 1); vi.advanceTimersByTime(1); }))]);
    expect(page).toMatchObject({ name: 'NVIDIA', candles: { length: 1260 } });
  } finally {
    vi.useRealTimers();
  }
});

test('earnings come from the SEC once in 12 hours, and an SEC that does not answer is not a company without results', async () => {
  const { deps, wait } = setup();
  const recent = { accessionNumber: ['1'], primaryDocument: ['a'], acceptanceDateTime: ['2026-11-18T21:20:00.000Z'], form: ['8-K'], items: ['2.02'] };
  const answer = deps.fetchSecJson;
  const fetchSecJson = vi.fn(async (url: string) => (url.includes('/submissions/') ? { filings: { recent } } : answer(url)));
  const live = { ...deps, fetchSecJson };
  await expect(listEarnings('NVDA', deps)).rejects.toThrow(UpstreamUnavailableError);
  expect(await listEarnings('nvda', live)).toEqual([Date.parse('2026-11-18T21:20:00Z') / 1000]);
  await listEarnings('NVDA', live);
  expect(fetchSecJson).toHaveBeenCalledExactlyOnceWith('https://data.sec.gov/submissions/CIK0001045810.json');
  wait(13 * 60 * MINUTE);
  await listEarnings('NVDA', live);
  expect(fetchSecJson).toHaveBeenCalledTimes(2);
  expect(await listEarnings('ZZZZ', live)).toEqual([]);
});
