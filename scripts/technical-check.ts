// Checks the Technical screen against the live services, and prints one line for each thing it checks.
// Run with `npm run technical-check`. Needs network access; the AI part needs GEMINI_API_KEY in .env.local.
import type { Candle, CandleSource, FetchInterval, TechnicalPageData, Timeframe } from '../src/technical/types';

const TICKERS = process.argv.length > 2 ? process.argv.slice(2).map((t) => t.toUpperCase()) : ['NVDA', 'MSFT', 'AMD', 'SNOW', 'NBIS', 'TSM'];
const COMPARED = TICKERS[0];
const INTERVALS: FetchInterval[] = ['1d', '1h', '5m'];

let failures = 0;
const line = (mark: 'OK  ' | 'FAIL' | 'SKIP', text: string) => {
  if (mark === 'FAIL') failures += 1;
  console.log(`${mark}  ${text}`);
};
const reason = (error: unknown): string => {
  if (!(error instanceof Error)) return String(error);
  const cause = Array.isArray(error.cause) ? error.cause.map(reason).join('; ') : error.cause === undefined ? '' : reason(error.cause);
  return cause ? `${error.message} (${cause})` : error.message;
};
const day = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);
const pct = (value: number | null) => (value === null ? '-' : `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`);
const span = (candles: Candle[]) => `${candles.length} bars, ${day(candles[0].t)} to ${day(candles[candles.length - 1].t)}`;

async function checkSource(source: CandleSource, required: boolean) {
  for (const interval of INTERVALS) {
    const name = `${source.id} ${COMPARED} ${interval}`;
    try {
      const candles = await source.fetchCandles(COMPARED, interval);
      if (candles?.length) line('OK  ', `${name}: ${span(candles)}`);
      else line(required ? 'FAIL' : 'SKIP', `${name}: no candles`);
    } catch (error) {
      line(required ? 'FAIL' : 'SKIP', `${name}: ${reason(error)}`);
    }
  }
}

function describe({ ticker, candles, source, readout, levels, trendLines, channel, notices }: TechnicalPageData): string {
  const { sma200d, sma200w, ema21, ema9 } = readout.pctFrom;
  return [
    `${ticker}: ${span(candles)} from ${source}`, `close ${readout.close.toFixed(2)}`,
    `from SMA200d ${pct(sma200d)}, SMA200w ${pct(sma200w)}, EMA21 ${pct(ema21)}, EMA9 ${pct(ema9)}`,
    `levels ${levels.length}`, `trend lines ${trendLines.map((l) => l.kind).join('+') || 'none'}`,
    `channel ${channel ? `R2 ${channel.r2.toFixed(2)}` : 'none'}`, `VWAP anchors ${readout.avwaps.map((a) => a.kind).join(' ')}`,
    ...notices.map((n) => n.text),
  ].join(' | ');
}

async function main() {
  try {
    process.loadEnvFile('.env.local');
  } catch {
    console.log('No .env.local found.');
  }
  // The server's own warnings come with long stack traces.
  console.warn = (text: string, error?: unknown) => console.log(`      note: ${text} ${error === undefined ? '' : reason(error)}`);
  // After the settings are loaded, because these read them.
  const { createYahooCandleSource } = await import('../src/sources/yahoo');
  const { createTwelveDataCandleSource } = await import('../src/sources/twelvedata');
  const { getOpinion, getTechnicalPage, NoGeminiKeyError } = await import('../src/server/technical');
  const { technicalPageDataSchema } = await import('../src/technical/schema');
  const { DEFAULT_SETTINGS } = await import('../src/technical/types');

  console.log('\n1. Price sources');
  const twelveDataKey = process.env.TWELVEDATA_API_KEY;
  await checkSource(createYahooCandleSource(), true);
  if (twelveDataKey) await checkSource(createTwelveDataCandleSource(twelveDataKey), false);
  else line('SKIP', 'twelvedata: no TWELVEDATA_API_KEY. It is needed only if Yahoo fails above.');

  console.log('\n2. Pages');
  const load = async (ticker: string, timeframe: Timeframe) => {
    try {
      const page = technicalPageDataSchema.parse(await getTechnicalPage(ticker, timeframe, DEFAULT_SETTINGS));
      line('OK  ', timeframe === '1d' ? describe(page) : `${ticker} ${timeframe}: ${span(page.candles)}, last VWAP ${page.lines.vwapSession?.at(-1)?.v?.toFixed(2) ?? '-'}`);
      return page;
    } catch (error) {
      line('FAIL', `${ticker} ${timeframe}: ${reason(error)}`);
      return null;
    }
  };
  const pages: (TechnicalPageData | null)[] = [];
  for (const ticker of TICKERS) pages.push(await load(ticker, '1d'));
  await load(COMPARED, '4h');
  await load(COMPARED, '1h');

  console.log('\n3. AI opinion');
  try {
    const opinion = await getOpinion(COMPARED, 'he');
    line('OK  ', `${COMPARED} from ${opinion.model}: ${opinion.stance}`);
    for (const text of [opinion.summary, opinion.trend, opinion.momentum, opinion.volume, opinion.levels, opinion.watchFor]) console.log(`      ${text}`);
  } catch (error) {
    line(error instanceof NoGeminiKeyError ? 'SKIP' : 'FAIL', `${COMPARED}: ${reason(error)}`);
  }

  const page = pages[0];
  if (page) {
    const value = (id: 'sma200d' | 'ema21' | 'cci20') => page.lines[id]?.at(-1)?.v?.toFixed(2) ?? '-';
    console.log(`\n4. To compare with another chart, ${COMPARED} daily, ${day(page.asOf.t)}${page.asOf.complete ? '' : ' (session still open)'}`);
    console.log(`      SMA 200: ${value('sma200d')} | EMA 21: ${value('ema21')} | CCI 20: ${value('cci20')}`);
  }
  console.log(`\n${failures === 0 ? 'ALL GOOD' : `${failures} FAILED`}`);
  process.exitCode = failures === 0 ? 0 : 1;
}

void main();
