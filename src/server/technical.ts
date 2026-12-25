import { SAMPLE_TICKERS } from '@/fixtures';
import { sampleInteresting } from '@/fixtures/technical/sampleInteresting';
import { sampleOpinion, samplePage } from '@/fixtures/technical/samplePage';
import type { Notice } from '@/src/contract/types';
import type { Lang } from '@/src/i18n/lang';
import { DEFAULT_MODEL, geminiClient, type Generate } from '@/src/news/gemini';
import { getCachedAnyAge, putCached } from '@/src/store/cache';
import { CandlesUnavailableError, loadCandles, type StoredCandles } from '@/src/store/candles';
import * as store from '@/src/store/marks';
import { findTicker, type TickerRow } from '@/src/store/tickers';
import { analyzeDaily, intradayChart } from '@/src/technical/assemble';
import { BIG_STOCKS } from '@/src/technical/bigStocks';
import { aggregateWeekly, isBarComplete, newYorkTime } from '@/src/technical/candles';
import type { InterestingCharts, InterestingStock } from '@/src/technical/interesting';
import { OPINION_VERSION, opinionInput, writeOpinion } from '@/src/technical/opinion';
import { findSetup } from '@/src/technical/setups';
import {
  DEFAULT_SETTINGS, type Candle, type FetchInterval, type Mark, type MarkKind, type Opinion, type TechnicalPageData,
  type TechSettings, type Timeframe,
} from '@/src/technical/types';
import { ensureTickers, formatDay, isFixtureMode, liveDeps, loadResultsTimes, once, UpstreamUnavailableError, type LiveDeps } from './live';

const LONG_AVERAGE = 200;   // days, and weeks
const SCANNED_AT_ONCE = 4;  // requests to a price source at the same time
const SEC_PATIENCE = 4000;  // milliseconds

export class TechnicalNotFoundError extends Error {
  constructor(ticker: string) {
    super(`No price history for ticker ${ticker}`);
    this.name = 'TechnicalNotFoundError';
  }
}

export class NoGeminiKeyError extends Error {
  constructor() {
    super('GEMINI_API_KEY is not set');
    this.name = 'NoGeminiKeyError';
  }
}

// ---- samples, for DATA_MODE=fixtures ---------------------------------------------------------------

function checkSample(ticker: string): void {
  if (!SAMPLE_TICKERS.some((t) => t === ticker.toUpperCase())) throw new TechnicalNotFoundError(ticker);
}

// In memory: changes are lost on restart.
let sampleMarks: Mark[] = [];
let lastSampleMark = 0;

// ---- page ----------------------------------------------------------------------------------------

/** The symbol as the SEC writes it (BRK-B for BRK.B), and its row there when it has one. */
function identify(ticker: string, { db }: LiveDeps): { symbol: string; row: TickerRow | null } {
  const asked = ticker.trim().toUpperCase();
  const row = findTicker(db, asked) ?? findTicker(db, asked.replaceAll('.', '-'));
  return { symbol: row?.ticker ?? asked, row };
}

/** Requests at the same time share one load. */
const candlesOf = ({ db, candleSources, now }: LiveDeps, symbol: string, interval: FetchInterval) =>
  once(db, `candles/${symbol}:${interval}`, () => loadCandles(db, candleSources, symbol, interval, now()));

const isDone = ({ candles, fetchedAt }: { candles: Candle[]; fetchedAt: string }, timeframe: Timeframe) =>
  isBarComplete(candles[candles.length - 1].t, timeframe, new Date(fetchedAt));

function noticesFor(timeframe: Timeframe, daily: StoredCandles, shown: StoredCandles): Notice[] {
  const notices: Notice[] = [];
  const stale = shown.stale ? shown : daily.stale ? daily : null;
  if (stale) {
    const { t } = stale.candles[stale.candles.length - 1];
    const day = stale === daily ? new Date(t * 1000).toISOString() : newYorkTime(t).date;
    notices.push({ level: 'warn', text: `Prices could not be updated. Showing those of ${formatDay(day)}.` });
  }
  if ([daily, shown].some(({ source }) => source === 'twelvedata')) {
    notices.push({ level: 'info', text: 'Yahoo Finance did not answer, so these prices are from Twelve Data.' });
  }
  if (timeframe === '1d') {
    const days = daily.candles.length;
    const weeks = aggregateWeekly(daily.candles).length - 1;   // the average uses finished weeks only
    if (days < LONG_AVERAGE) notices.push({ level: 'info', text: `The 200-day average needs 200 days of trading; this stock has ${days}.` });
    if (weeks < LONG_AVERAGE) notices.push({ level: 'info', text: `The 200-week average needs 200 weeks of trading; this stock has ${weeks}.` });
  }
  return notices;
}

/** The hourly candles, which a chart finer than a day cannot do without, and the 5-minute ones, which only refine its VWAP. */
async function loadIntraday(symbol: string, deps: LiveDeps): Promise<{ hourly: StoredCandles | null; fiveMinute: Candle[] }> {
  const [hourly, fine] = await Promise.all([
    candlesOf(deps, symbol, '1h'),
    candlesOf(deps, symbol, '5m').catch((error) => {
      console.warn(`No 5-minute prices for ${symbol}:`, error);
      return null;
    }),
  ]);
  // Old 5-minute candles may lack the end of today, and the VWAP would stand still there.
  return { hourly, fiveMinute: fine && !fine.stale ? fine.candles : [] };
}

/**
 * The SEC gives only the name and the date of the results, so a chart does not wait long for it. A slow answer is still
 * stored when it comes, and is there the next time.
 */
async function withoutWaiting<T>(answer: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const patience = new Promise<T>((resolve) => { timer = setTimeout(() => resolve(fallback), SEC_PATIENCE); });
  return Promise.race([answer, patience]).finally(() => clearTimeout(timer));
}

async function buildTechnicalPage(ticker: string, timeframe: Timeframe, settings: TechSettings, deps: LiveDeps): Promise<TechnicalPageData> {
  // Without the SEC's list there is no name, but the chart does not need one.
  await withoutWaiting(ensureTickers(deps).catch((error) => console.warn('No ticker list for the technical page:', error)), undefined);
  const { symbol, row } = identify(ticker, deps);
  const [daily, intraday, resultsAt] = await Promise.all([
    candlesOf(deps, symbol, '1d'),
    timeframe === '1d' ? null : loadIntraday(symbol, deps),
    row ? withoutWaiting(loadResultsTimes(row, deps), []) : [],
  ]);
  if (!daily) throw new TechnicalNotFoundError(ticker);
  if (intraday && !intraday.hourly) throw new CandlesUnavailableError(`No hourly prices for ${symbol}`);

  const marks = store.listMarks(deps.db, symbol);
  const analysis = analyzeDaily(daily.candles, { settings, marks, resultsAt, complete: isDone(daily, '1d') });
  const shown = intraday?.hourly ?? daily;
  const chart = timeframe === '1d' ? analysis.chart
    : intradayChart(timeframe, shown.candles, intraday!.fiveMinute, analysis.anchors);
  return {
    ticker: symbol, name: row?.name ?? symbol,
    currency: 'USD',   // the sources are asked for US listings
    timeframe, ...chart, levels: analysis.levels, readout: analysis.readout, settings,
    asOf: { t: chart.candles[chart.candles.length - 1].t, complete: isDone({ ...chart, fetchedAt: shown.fetchedAt }, timeframe) },
    source: shown.source, fetchedAt: shown.fetchedAt, notices: noticesFor(timeframe, daily, shown),
  };
}

/** Live prices, or a sample page when DATA_MODE is `fixtures`. */
export async function getTechnicalPage(
  ticker: string, timeframe: Timeframe, settings: TechSettings, deps?: LiveDeps,
): Promise<TechnicalPageData> {
  if (!deps && isFixtureMode()) {
    checkSample(ticker);
    return { ...samplePage(ticker, timeframe), settings };
  }
  try {
    return await buildTechnicalPage(ticker, timeframe, settings, deps ?? liveDeps());
  } catch (error) {
    if (error instanceof CandlesUnavailableError) throw new UpstreamUnavailableError('upstream_unavailable', error);
    throw error;
  }
}

// ---- interesting charts --------------------------------------------------------------------------

/** The big stocks whose daily chart shows something now, by the levels that their own chart page draws. */
export async function listInterestingCharts(settings: TechSettings, given?: LiveDeps): Promise<InterestingCharts> {
  if (!given && isFixtureMode()) return sampleInteresting();
  const deps = given ?? liveDeps();
  const loaded = new Map<string, StoredCandles>();
  const found = new Map<string, InterestingStock>();
  const failed = new Set<string>();

  async function scan({ ticker, name }: typeof BIG_STOCKS[number]) {
    try {
      const daily = await candlesOf(deps, ticker, '1d');
      if (!daily) throw new TechnicalNotFoundError(ticker);
      const setup = findSetup(daily.candles, { settings, marks: store.listMarks(deps.db, ticker), complete: isDone(daily, '1d') });
      loaded.set(ticker, daily);
      if (setup) found.set(ticker, { ticker, name, ...setup, oldPricesT: daily.stale ? daily.candles[daily.candles.length - 1].t : null });
    } catch (error) {
      console.warn(`${ticker} was left out of the interesting charts:`, error);
      failed.add(ticker);
    }
  }
  const waiting = [...BIG_STOCKS];
  await Promise.all(Array.from({ length: SCANNED_AT_ONCE }, async () => {
    for (let stock = waiting.shift(); stock; stock = waiting.shift()) await scan(stock);
  }));

  const all = [...loaded.values()];
  const newest = all.reduce<StoredCandles | null>((best, one) => (best && best.candles.at(-1)!.t >= one.candles.at(-1)!.t ? best : one), null);
  return {
    // In the order of the list, and not in the order in which the prices came.
    stocks: BIG_STOCKS.flatMap(({ ticker }) => found.get(ticker) ?? []),
    failed: BIG_STOCKS.map(({ ticker }) => ticker).filter((ticker) => failed.has(ticker)),
    scanned: all.length,
    sources: [...new Set(all.map(({ source }) => source))],
    asOf: newest && { t: newest.candles.at(-1)!.t, complete: isDone(newest, '1d') },
  };
}

// ---- marks ---------------------------------------------------------------------------------------

export async function listMarks(ticker: string, deps?: LiveDeps): Promise<Mark[]> {
  if (!deps && isFixtureMode()) return sampleMarks.filter((m) => m.ticker === ticker.toUpperCase());
  const live = deps ?? liveDeps();
  return store.listMarks(live.db, identify(ticker, live).symbol);
}

/** The same mark twice is one mark. */
export async function addMark(ticker: string, kind: MarkKind, value: number, deps?: LiveDeps): Promise<Mark> {
  if (!deps && isFixtureMode()) {
    const existing = (await listMarks(ticker)).find((m) => m.kind === kind && m.value === value);
    if (existing) return existing;
    const mark: Mark = { id: ++lastSampleMark, ticker: ticker.toUpperCase(), kind, value };
    sampleMarks.push(mark);
    return mark;
  }
  const live = deps ?? liveDeps();
  return store.addMark(live.db, identify(ticker, live).symbol, kind, value);
}

export async function removeMark(ticker: string, id: number, deps?: LiveDeps): Promise<void> {
  if (!deps && isFixtureMode()) {
    sampleMarks = sampleMarks.filter((m) => m.id !== id || m.ticker !== ticker.toUpperCase());
    return;
  }
  const live = deps ?? liveDeps();
  store.removeMark(live.db, identify(ticker, live).symbol, id);
}

// ---- AI opinion ----------------------------------------------------------------------------------

export interface OpinionDeps { live: LiveDeps; generate: Generate | null; model: string; }

function opinionDeps(): OpinionDeps {
  const key = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  return { live: liveDeps(), generate: key ? geminiClient(key, model) : null, model };
}

/** The stored reading of the last daily candle, or a new one from the model. */
export async function getOpinion(ticker: string, lang: Lang, given?: OpinionDeps): Promise<Opinion> {
  if (!given && isFixtureMode()) {
    checkSample(ticker);
    return { ...sampleOpinion, lang };
  }
  const { live, generate, model } = given ?? opinionDeps();
  if (!generate) throw new NoGeminiKeyError();
  const page = await getTechnicalPage(ticker, '1d', DEFAULT_SETTINGS, live);
  const key = JSON.stringify([OPINION_VERSION, page.ticker, lang, page.asOf.t, page.asOf.complete]);
  return once(live.db, `opinion/${key}`, async () => {
    const stored = getCachedAnyAge<Opinion>(live.db, 'opinion', key);
    if (stored) return stored.body;
    const opinion = await writeOpinion(generate, opinionInput(page), lang, model, live.now());
    putCached(live.db, 'opinion', key, opinion, live.now());
    return opinion;
  });
}
