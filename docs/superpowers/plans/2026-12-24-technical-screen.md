# Technical Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Technical screen that shows a candle chart of any US stock with the owner's indicators, automatic support, resistance, trend lines and a channel, and an AI reading of the computed figures.

**Architecture:** Candle sources (Yahoo, then Twelve Data) return one shape; pure functions in `src/technical/` turn daily candles into indicator lines, pivots, levels, trend lines, a channel and a readout; one server function assembles a `TechnicalPageData` object per ticker and timeframe; the interface renders only that object with `lightweight-charts`. The contract and a sample page builder are created first, so every workstream builds against them without waiting for the others or for the network.

**Tech Stack:** As the rest of the app (Next.js 15 App Router, React 19, TypeScript strict, Tailwind 4, better-sqlite3, zod, Vitest), plus `lightweight-charts` 5.4.

**Spec:** `docs/superpowers/specs/2026-12-24-technical-screen-design.md`. Read it before starting any task. It holds every rule in words; this plan holds the names, files and tests.

## How this plan is executed

| Workstream | Tasks | Depends on | Owns (only this workstream edits these) |
| --- | --- | --- | --- |
| **T0 Foundation** | 1, 2 | nothing | everything it creates, until merged |
| **A Candles** | 3, 4, 5 | T0 merged | `src/sources/yahoo/`, `src/sources/twelvedata/`, `src/technical/candles.ts`, `src/store/candles.ts` |
| **B Indicators** | 6 | T0 merged | `src/technical/indicators.ts` |
| **C Structure** | 7, 8, 9 | T0 merged | `src/technical/pivots.ts`, `levels.ts`, `trendlines.ts`, `channel.ts`, `trend.ts` |
| **D Chart page** | 10, 11 | T0 merged | `src/ui/technical/` except `help/` and `OpinionCard.tsx`; `app/technical/[ticker]/`; `messages.ts` → `technical.chart` |
| **E Menu, list and explanations** | 12, 13 | T0 merged | `app/layout.tsx`, `app/technical/page.tsx`, `src/ui/shell/NavLinks.tsx`, `SectionSwitch.tsx`, `SearchBox.tsx`, `src/ui/technical/help/`, `content/technical/`, `content/he/technical/`, both glossaries; `messages.ts` → `technical.shell` |
| **F AI opinion** | 14 | T0 merged | `src/technical/opinion.ts`, `src/ui/technical/OpinionCard.tsx`; `messages.ts` → `technical.opinion` |
| **T2 Integration** | 15, 16 | A–F merged | `src/technical/readout.ts`, `src/server/technical.ts`, `src/store/marks.ts`, `src/store/db.ts`, `app/api/technical/`, `scripts/`, `README.md`, `docs/STATUS.md` |

A to F run in parallel, each on its own branch and pull request, merged to `main` once `npm run check` passes. No workstream edits `src/technical/types.ts` or `schema.ts` after T0; if the contract is wrong, stop and report. `src/i18n/messages.ts` is shared: each workstream edits only its own sub-object of `technical`, in both `en` and `he`.

Cloud workers cannot reach Yahoo or Twelve Data. Nothing in T0 or A–F may call the network in a test; recorded answers are in `fixtures/yahoo/` and `fixtures/twelvedata/`. The live check in Task 16 runs on the owner's Mac.

## What T0 settled

T0 is built. Where it differs from the text of Tasks 1 and 2, or adds to it:

- `Pivot.i` counts from the start of the whole daily history, not of the candles on the page. To place a pivot on the chart, use `t`.
- `technicalPageDataSchema` also rejects a line that does not have one point per candle at the same `t`. Anchored VWAP points are not checked; before the anchor they are `null`.
- Until Task 15 the routes answer sample data in every `DATA_MODE`, for the six `SAMPLE_TICKERS`. Any other ticker is a 404, also for the opinion. The sample page carries a notice that its prices are not real.
- In the sample, `volumeAvg50` is an average of the volumes and `cci20` moves around zero, so that both fit their panes. The resistance is the highest close of the last 250 bars, because the 80th percentile lies under the last close. The 4-hour candles are joined from the hourly ones.
- The sample has 60 4-hour candles and 210 hourly ones, fewer than the first view of 120 4-hour bars in Task 10, and an `earnings` anchor on every timeframe, plus `ytd` on daily.
- `sampleRows`: NBIS has `null` for the 200-day distance, long trend and CCI. TSM has `null` everywhere.
- Marks: a wrong `POST` body is 400 `invalid_mark`, a missing or wrong `id` is 400 `missing_id`, `DELETE` answers 204, and adding the same mark twice returns the first one.

## Global Constraints

- Free data only. New hosts allowed: `query1.finance.yahoo.com`, `api.twelvedata.com`. No Alpha Vantage or Finnhub request is added.
- One Yahoo request per ticker and timeframe per refresh. Stored candles are replaced whole, never merged, so a new split cannot leave two price scales.
- Refresh: while the US regular session is open (weekdays 09:30–16:00 New York), every kind of candle at most every 15 minutes; otherwise at most every 12 hours.
- Prices are split-adjusted and not dividend-adjusted. Missing values are `null`, never zero.
- Timeframes shown: daily (default), 4-hour and 1-hour. No chart finer than one hour is ever shown; 5-minute bars are fetched only to compute the session VWAP.
- All geometry (pivots, levels, trend lines, channel) is computed on daily candles in bar-index space.
- Defaults: SMA 200 daily, SMA 200 weekly, EMA 21, EMA 9, CCI 20, volume average 50, ATR 14, pivot strength 5 (choices 3, 5, 8), level lookback 500 bars, at most 4 levels per side within 25% of the price, trend-line lookback 250 bars, channel 120 bars (choices 60, 120, 250) drawn at R² ≥ 0.5.
- The AI receives computed figures only. Its text describes and never advises buying or selling, and names no price target. It is asked for only when the owner presses the button.
- Interface text is in `src/i18n/messages.ts` in English and Hebrew. Time on charts runs left to right in both. Tickers and numbers inside Hebrew text use the existing `Ltr` helper.
- Secrets in `.env.local`: new optional `TWELVEDATA_API_KEY`; `GEMINI_API_KEY` and `GEMINI_MODEL` already exist.
- Same design as the rest of the site (the open page of PR 15): no boxed cards, the same widths, type, spacing and colour tokens as `src/ui/stock/ChartPage.tsx` and `StockView.tsx`. Reuse existing components before writing new ones.
- The top bar stays as it is, with one more plain link, Technical.
- Usable at 375 px: the chart takes the full width, and the overlay switches scroll sideways in one row.
- `npm run check` must pass before every merge. Commit after every step that says "Commit".

## Review Focus

1. **Short history** (NBIS trades since October 2024: 547 daily bars, fewer than 200 weeks): `sma200w` is all `null`, the page loads, and a notice says how many weeks are missing. Test in Task 15.
2. **The price source fails or changes shape** (HTTP 429, an HTML page, missing arrays): Twelve Data is tried when a key is set; otherwise stored candles are shown with their date; with nothing stored the route answers 503, never a crash. Tests in Tasks 3 and 5.
3. **Bars with holes** (Yahoo returns `null` prices on some bars; hourly bars with zero volume): bars with a `null` price are dropped; a VWAP over zero volume is `null`, not `NaN`. Tests in Tasks 3 and 6.
4. **The unfinished bar** (the session is open, or closed early as on December 24): `asOf.complete` is `false`, and relative volume and the CCI zone in the readout use the last finished bar. Test in Task 15.
5. **Flat or tiny inputs** (a new listing with 30 bars, a halted stock with equal highs and lows): no pivots, levels, lines or channel are returned, CCI is `null` where the mean deviation is zero, and nothing divides by zero. Tests in Tasks 6, 7, 8 and 9.

---

## File map

```
src/technical/types.ts, schema.ts          T0  the contract and its zod schema
fixtures/technical/synthetic.ts            T0  seeded candles for tests
fixtures/technical/samplePage.ts           T0  a valid TechnicalPageData with placeholder overlays
fixtures/yahoo/, fixtures/twelvedata/      (recorded, already in the repo)
src/sources/yahoo/, src/sources/twelvedata/  A  candle adapters
src/technical/candles.ts                   A   weekly and 4-hour aggregation, sessions, market hours
src/store/candles.ts                       A   stored candles and the refresh rule
src/technical/indicators.ts                B
src/technical/pivots.ts, levels.ts, trendlines.ts, channel.ts, trend.ts   C
src/ui/technical/                          D   TechnicalChart, OverlaySwitches, LevelsList, RulesPanel, ReadoutTable, TechnicalView, technicalApi.ts, overlays.ts
app/technical/[ticker]/page.tsx            D
app/layout.tsx, src/ui/shell/NavLinks.tsx, SectionSwitch.tsx   E
app/technical/page.tsx                                         E
src/ui/technical/help/OverlayHelp.tsx, content/technical/*.json, content/he/technical/*.json   E
src/technical/opinion.ts, src/ui/technical/OpinionCard.tsx     F
src/technical/readout.ts, src/server/technical.ts, src/store/marks.ts   T2
app/api/technical/[ticker]/route.ts, .../marks/route.ts, .../opinion/route.ts, app/api/technical/watchlist/route.ts   T0 stubs -> T2
```

---

# Stage T0: Foundation (one worker, sequential)

### Task 1: The contract

**Files:** Create `src/technical/types.ts`, `src/technical/schema.ts`; Test `src/technical/schema.test.ts`. Modify `package.json` (add `lightweight-charts@^5.4.0`), `.env.example`, `src/ui/shell/paths.ts`, `src/i18n/messages.ts`.

**Interfaces — Produces** (exact; every other task imports these):

```ts
// src/technical/types.ts
import type { Lang } from '@/src/i18n/lang';
import type { Notice } from '@/src/contract/types';

export type Timeframe = '1d' | '4h' | '1h';            // what a chart can show
export type FetchInterval = '1d' | '1h' | '5m';        // what a source is asked for
/** t: unix seconds. For daily and weekly candles it is 00:00 UTC of the New York session date (the week's first
 *  session for a weekly one). For intraday candles it is the real start of the bar. */
export interface Candle { t: number; o: number; h: number; l: number; c: number; v: number; }
export type CandleSourceId = 'yahoo' | 'twelvedata' | 'sample';
/** null when the source does not know the symbol. Throws when it cannot be reached or answers nonsense. */
export interface CandleSource { id: CandleSourceId; fetchCandles(ticker: string, interval: FetchInterval): Promise<Candle[] | null>; }

export interface LinePoint { t: number; v: number | null; }
export const LINE_IDS = ['sma200d', 'sma200w', 'ema21', 'ema9', 'volumeAvg50', 'cci20', 'vwapSession'] as const;
export type LineId = typeof LINE_IDS[number];
export type AnchorKind = 'ytd' | 'high52w' | 'low52w' | 'earnings' | 'custom';
export interface AnchoredVwap { id: string; kind: AnchorKind; anchorT: number; points: LinePoint[]; last: number | null; markId?: number; }

export interface Pivot { i: number; t: number; side: 'high' | 'low'; price: number; }   // i: index in the daily candles
export interface Level { id: string; kind: 'support' | 'resistance' | 'atPrice'; price: number; low: number; high: number;
  touches: Pivot[]; score: number; origin: 'auto' | 'manual'; markId?: number; }
export interface TrendLine { kind: 'up' | 'down'; from: { t: number; price: number }; to: { t: number; price: number };
  valueNow: number; touches: number; slopePctPerMonth: number; }   // `to` is on the last bar; a month is 21 bars
export interface Channel { bars: number; from: { t: number; mid: number }; to: { t: number; mid: number };
  halfWidth: number; slopePctPerMonth: number; r2: number; position: number; }   // position: 0 lower line, 1 upper line
export type TrendState = 'up' | 'down' | 'sideways';

export interface Readout {
  close: number; changePct: number | null;
  pctFrom: Record<'sma200d' | 'sma200w' | 'ema21' | 'ema9', number | null>;   // (close / line − 1) × 100
  sma200dSlopePctPerMonth: number | null;
  emaCross: { state: 'above' | 'below'; barsSince: number } | null;            // EMA 9 against EMA 21
  cci: { value: number; zone: 'overbought' | 'oversold' | 'neutral' } | null;  // above +100, below −100
  relVolume: number | null;                                                    // volume / its 50-bar average
  trend: { short: TrendState | null; medium: TrendState | null; long: TrendState | null };
  high52w: { price: number; pctAway: number }; low52w: { price: number; pctAway: number };
  nearestSupport: { price: number; pctAway: number; touches: number } | null;
  nearestResistance: { price: number; pctAway: number; touches: number } | null;
  channelPosition: number | null;
  avwaps: { kind: AnchorKind; anchorT: number; pctAway: number }[];
}

export const PIVOT_STRENGTHS = [3, 5, 8] as const;
export const CHANNEL_BARS = [60, 120, 250] as const;
export interface TechSettings { pivotStrength: typeof PIVOT_STRENGTHS[number]; channelBars: typeof CHANNEL_BARS[number]; }
export const DEFAULT_SETTINGS: TechSettings = { pivotStrength: 5, channelBars: 120 };

export interface TechnicalPageData {
  ticker: string; name: string; currency: string; timeframe: Timeframe;
  candles: Candle[];                                  // oldest first: '1d' last 1,260; '4h' and '1h' all (about 2 years)
  lines: Partial<Record<LineId, LinePoint[]>>;        // each as long as candles, same t
  anchoredVwaps: AnchoredVwap[];                      // on '4h' and '1h', only anchors inside the hourly history
  levels: Level[]; pivots: Pivot[];                   // pivots: '1d' only
  trendLines: TrendLine[]; channel: Channel | null;   // '1d' only
  readout: Readout;                                   // always from daily candles
  settings: TechSettings;
  asOf: { t: number; complete: boolean };             // the last bar, and whether its session has ended
  source: CandleSourceId; fetchedAt: string; notices: Notice[];
}
export type MarkKind = 'anchor' | 'level' | 'hiddenLevel';      // value: unix seconds for 'anchor', a price otherwise
export interface Mark { id: number; ticker: string; kind: MarkKind; value: number; }
export type Stance = 'bullish' | 'neutral' | 'bearish';
export interface Opinion { stance: Stance; summary: string; trend: string; momentum: string; volume: string; levels: string;
  watchFor: string; lang: Lang; model: string; asOfT: number; createdAt: string; }
export interface TechnicalRow { ticker: string; name: string; close: number | null; changePct: number | null;
  pctFromSma200d: number | null; trendShort: TrendState | null; trendLong: TrendState | null; cci: number | null; }
```

`schema.ts` exports `technicalPageDataSchema`, `opinionSchema`, `markSchema`, `technicalRowSchema` mirroring these types.

- [ ] **Step 1:** Write the types and schemas. Test: `technicalPageDataSchema.parse` accepts a hand-written minimal page (two candles, empty overlays) and rejects one whose candle lacks `c`.
- [ ] **Step 2:** `paths.ts`: add `technicalPath(ticker: string, timeframe?: Timeframe)` → `/technical/NVDA`, with `?tf=4h` or `?tf=1h` when not daily, and `timeframeFromQuery(params: { tf?: string | string[] }): Timeframe` (default `'1d'`). Test both.
- [ ] **Step 3:** `messages.ts`: add to `en` and `he` a `technical: { chart: {}, shell: {}, opinion: {} }` object, each sub-object preceded by a comment naming its owner. `.env.example`: add `TWELVEDATA_API_KEY=` with the comment "Optional. Free key from https://twelvedata.com/pricing. Used for price history only when Yahoo Finance does not answer."
- [ ] **Step 4:** `npm install`, `npm run check`. Commit: `feat: technical screen contract`.

### Task 2: Sample data and stub routes

**Files:** Create `fixtures/technical/synthetic.ts`, `fixtures/technical/samplePage.ts`, `fixtures/technical/fixtures.test.ts`, `src/server/technical.ts`, `app/api/technical/[ticker]/route.ts`, `app/api/technical/[ticker]/marks/route.ts`, `app/api/technical/[ticker]/opinion/route.ts`, `app/api/technical/watchlist/route.ts`, `src/ui/technical/help/OverlayHelp.tsx`.

**Interfaces — Produces:**

```ts
// fixtures/technical/synthetic.ts
/** Seeded daily candles ending on 2026-12-24, weekdays only. Deterministic for a seed. */
export function syntheticDaily(bars = 2600, seed = 7): Candle[];
/** Candles with o = c = close, h = close + spread, l = close − spread, v = 1000, one weekday apart. */
export function fromCloses(closes: number[], spread = 0.5): Candle[];
// fixtures/technical/samplePage.ts
export function samplePage(ticker: string, timeframe: Timeframe): TechnicalPageData;   // source: 'sample'
export const sampleOpinion: Opinion; export const sampleRows: TechnicalRow[];
// src/server/technical.ts   (stubs here; real in Task 15)
export class TechnicalNotFoundError extends Error {}
export function getTechnicalPage(ticker: string, timeframe: Timeframe, settings: TechSettings): Promise<TechnicalPageData>;
export function listTechnicalRows(): Promise<TechnicalRow[]>;
export function listMarks(ticker: string): Promise<Mark[]>;
export function addMark(ticker: string, kind: MarkKind, value: number): Promise<Mark>;
export function removeMark(ticker: string, id: number): Promise<void>;
export function getOpinion(ticker: string, lang: Lang): Promise<Opinion>;
// src/ui/technical/help/OverlayHelp.tsx   (renders null here; real in Task 13)
export type OverlayId = LineId | 'anchoredVwap' | 'levels' | 'trendLines' | 'channel' | 'volume';
export function OverlayHelp(props: { id: OverlayId }): JSX.Element | null;
```

Routes: `GET /api/technical/[ticker]?tf=&strength=&channel=` → `TechnicalPageData`, 404 `{ error: 'not_found' }`, 503 through `unavailableResponse`. `GET|POST|DELETE /api/technical/[ticker]/marks` (`POST` body `{ kind, value }` → `Mark`; `DELETE ?id=`). `POST /api/technical/[ticker]/opinion` body `{ lang }` → `Opinion`. `GET /api/technical/watchlist` → `TechnicalRow[]`. Invalid `strength` or `channel` fall back to the defaults.

- [ ] **Step 1:** `syntheticDaily`: a `mulberry32(seed)` generator; start at 100; each day `close = prev × (1 + 0.0004 + 0.02 × (rand − 0.5))`, `open = prev close`, `high = max(o, c) × (1 + 0.01 × rand)`, `low = min(o, c) × (1 − 0.01 × rand)`, `volume = round(1e6 × (0.5 + rand))`. Tests: 2,600 bars, strictly increasing `t`, no weekend dates, `l ≤ min(o, c)` and `h ≥ max(o, c)` on every bar, and the same seed gives the same last close.
- [ ] **Step 2:** `samplePage`: candles from `syntheticDaily` (for `'1h'`, 7 bars per day over the last 30 days, starting 09:30 New York, by splitting each day evenly; for `'4h'`, 2 bars per day at 09:30 and 13:30). Overlays are placeholders, clearly commented as such: every line is a simple moving average of the closes with a different length; two levels at the 20th and 80th percentile of the last 250 closes; one trend line from the lowest low of the last 250 bars to the last bar; a channel from the first to the last close of the last 120 bars with `halfWidth` 5% of the price; a readout filled with plausible constants. Test: `technicalPageDataSchema.parse(samplePage('NVDA', tf))` passes for all three timeframes.
- [ ] **Step 3:** Stub server functions return the samples (marks are kept in a module-level array). Write the four routes. Test in `app/api/api.test.ts` style: `GET /api/technical/NVDA` answers 200 with a schema-valid body; `?tf=bogus` answers the daily page.
- [ ] **Step 4:** `npm run check`. Commit: `feat: technical sample data and stub API`. Merge T0.

---

# Stage 1: Parallel workstreams

## Workstream A: Candles

### Task 3: Yahoo adapter

**Files:** Create `src/sources/yahoo/index.ts`; Test `src/sources/yahoo/index.test.ts`.

**Interfaces — Produces:** `createYahooCandleSource(fetchJson?: (url: string) => Promise<unknown>): CandleSource` with `id: 'yahoo'`; `fetchYahooJson(url)`.

- URLs: `'1d'` → `https://query1.finance.yahoo.com/v8/finance/chart/<T>?range=10y&interval=1d&events=splits`; `'1h'` → `...?range=730d&interval=1h&includePrePost=false`; `'5m'` → `...?range=60d&interval=5m&includePrePost=false`. Hourly bars start at 09:30 New York, seven a session, the last one 30 minutes long. Never `range=max`: Yahoo then answers monthly bars.
- `fetchYahooJson` sends `User-Agent: Mozilla/5.0`, times out after 10 seconds, and throws `Error('Yahoo Finance answered <status>')` on a non-2xx answer. On 404 it returns the parsed body, which carries the error object.
- Parse with zod. `chart.error.code === 'Not Found'` or `result: null` → `null`. Daily `t` is 00:00 UTC of the bar's New York date (`Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' })`); intraday `t` is the timestamp as given. Drop a bar when any of open, high, low, close is `null`; a `null` volume becomes 0. If `meta.dataGranularity` is not the interval asked for, throw.

- [ ] **Step 1:** Tests on the recorded files: `chart-1d.sample.json` → 5 candles, first `{ t: Date.UTC(2026, 11, 18) / 1000, o: 137.69, h: 141.72, l: 134.57, c: 141.22, v: 380771500 }` (prices `toBeCloseTo(…, 2)`), last `t` December 24; `chart-5m.sample.json` → 4 candles, first `t` 1798122600; `chart-unknown.sample.json` → `null`; a copy of the daily sample with `close[1] = null` → 4 candles; a copy with `dataGranularity: '1mo'` → throws; `fetchJson` is called with the exact daily URL for `NVDA`, and with `range=730d&interval=1h` for `'1h'`.
- [ ] **Step 2:** Implement. Run the tests. Commit: `feat: Yahoo candle source`.

### Task 4: Twelve Data adapter

**Files:** Create `src/sources/twelvedata/index.ts`; Test `src/sources/twelvedata/index.test.ts`.

**Interfaces — Produces:** `createTwelveDataCandleSource(apiKey: string, fetchJson?): CandleSource` with `id: 'twelvedata'`.

- URL: `https://api.twelvedata.com/time_series?symbol=<T>&interval=1day|1h|5min&outputsize=5000&adjust=splits&timezone=America/New_York&apikey=<key>`. Errors name the service and never the URL, because it holds the key. Whether its hourly bars start at 09:30 New York like Yahoo's was not checked; if a `1h` answer has bars that start on the hour, throw, so that the store falls back to stored candles instead of mixing two grids.
- Answers: `{ status: 'ok', values: [...] }` newest first, numbers as strings → reverse to oldest first. `{ status: 'error', code: 400 | 404 }` → `null`; any other error code throws `Error('Twelve Data answered <code>')`. Daily `datetime` `'2026-12-24'` → 00:00 UTC of that date. Intraday `'2026-12-24 12:55:00'` is New York wall time → real unix seconds (find the offset with `Intl.DateTimeFormat` for that date; December is −5 hours, July −4).

- [ ] **Step 1:** Tests: the recorded `time_series-1day.sample.json` → 3 candles oldest first, first `{ t: Date.UTC(2026, 11, 22) / 1000, c: 341.54001, v: 32541400 }`; an intraday value `'2026-12-24 12:55:00'` → `t === Date.UTC(2026, 11, 24, 17, 55) / 1000`, and `'2026-07-01 09:30:00'` → `Date.UTC(2026, 6, 1, 13, 30) / 1000`; `{ status: 'error', code: 404 }` → `null`; code 429 throws and the message does not contain the key.
- [ ] **Step 2:** Implement. Commit: `feat: Twelve Data candle source`.

### Task 5: Weekly and 4-hour candles, sessions and the store

**Files:** Create `src/technical/candles.ts`, `src/store/candles.ts`; Tests beside them.

**Interfaces — Produces:**

```ts
// src/technical/candles.ts
export function aggregateWeekly(daily: Candle[]): Candle[];   // weeks start on Monday (UTC date of t); t of the week's first bar;
                                                               // o first, h max, l min, c last, v sum
/** Two candles a session from hourly ones: bars starting 09:30–12:30 New York, and 13:30–15:30. t of the block's first bar. */
export function aggregateFourHour(hourly: Candle[]): Candle[];
export function sessionsOf(intraday: Candle[]): Candle[][];    // grouped by New York date, oldest first
export function isRegularSession(now: Date): boolean;          // Mon–Fri 09:30–16:00 New York; holidays are not known
export function isBarComplete(lastT: number, timeframe: Timeframe, now: Date): boolean;
// src/store/candles.ts
export interface StoredCandles { candles: Candle[]; source: CandleSourceId; fetchedAt: string; stale: boolean; }
export class CandlesUnavailableError extends Error {}
/** Tries each source in order; stores the first answer; on failure of all returns stored candles with stale: true.
 *  Returns null when a source says the symbol is unknown. Throws CandlesUnavailableError with nothing stored. */
export function loadCandles(db: Database, sources: CandleSource[], ticker: string, interval: FetchInterval, now: Date): Promise<StoredCandles | null>;
export function maxAgeMs(now: Date): number;
```

Storage reuses `getCachedAnyAge` and `putCached` from `src/store/cache.ts` with source `'candles'` and key `<TICKER>:<timeframe>`; the body is `{ candles, source }`. No new table.

`isBarComplete`: a daily bar is complete when `now` is past 16:00 New York on its date, or its date is before today's New York date; a 1-hour bar when `now ≥ t + 3600` or it is past 16:00 New York on its date; a 4-hour bar when it is past 13:30 New York on its date for a morning bar, and past 16:00 for an afternoon one.

- [ ] **Step 1:** Tests for `candles.ts`: ten weekday candles from Monday 2026-12-14 → two weekly candles with the first open, last close, summed volume and the Monday `t`; a week whose Monday is missing starts on Tuesday; `aggregateFourHour` on two sessions of seven hourly bars gives four candles with `t` at 14:30 and 18:30 UTC in December, the morning one summing four bars' volume and the afternoon one three, and a session with only its first three bars gives one candle; `sessionsOf` splits bars at 2026-12-23 20:55 UTC and 2026-12-24 14:30 UTC into two sessions; `isRegularSession(2026-12-24T15:00Z)` true, `…T21:30Z` false, Saturday false, and `2026-07-01T13:45Z` true (daylight time); `isBarComplete` for a daily bar of December 24 is false at 15:00Z and true at 21:01Z.
- [ ] **Step 2:** Tests for `loadCandles` with fake sources and an in-memory database: a fresh answer is stored and returned with `stale: false`; a second call inside `maxAgeMs` calls no source; the first source throws and the second answers → the second's id is stored; all throw with candles stored → `stale: true` and the old `fetchedAt`; all throw with nothing stored → `CandlesUnavailableError`; a source returns `null` → `null` and nothing stored; an empty array from a source counts as a failure. `maxAgeMs` is 15 minutes in an open session and 12 hours otherwise.
- [ ] **Step 3:** Implement both files. `npm run check`. Commit: `feat: candle store and aggregation`.

## Workstream B: Indicators

### Task 6: Indicator functions

**Files:** Create `src/technical/indicators.ts`; Test `src/technical/indicators.test.ts`.

**Interfaces — Produces** (every array is as long as its input; `null` where there is not enough data):

```ts
export function sma(values: number[], n: number): (number | null)[];
export function ema(values: number[], n: number): (number | null)[];
export function cci(candles: Candle[], n: number): (number | null)[];
export function atr(candles: Candle[], n: number): (number | null)[];        // Wilder: first = mean of the first n true ranges
export function anchoredVwap(candles: Candle[], anchorIndex: number): (number | null)[];   // null before the anchor
export function sessionVwap(intraday: Candle[]): (number | null)[];          // restarts at each New York date
/** For each coarse candle, the value at the last fine candle that starts before the coarse one ends
 *  (the next coarse candle's t, or t + lastBarSeconds for the last). null when there is none in its session. */
export function sampleAtBarEnds(coarse: Candle[], fine: Candle[], fineValues: (number | null)[], lastBarSeconds: number): (number | null)[];
/** Weekly values spread onto daily bars: each day gets the value of the last finished week before it. */
export function weeklyOnDaily(daily: Candle[], weekly: Candle[], weeklyValues: (number | null)[]): (number | null)[];
export function slopePctPerMonth(line: (number | null)[], i: number): number | null;   // (line[i] / line[i − 21] − 1) × 100
```

Formulas are in the spec. `cci` is `null` where the mean deviation is 0. Both VWAPs are `null` while the running volume is 0.

- [ ] **Step 1:** Write the tests on these 12 candles `[o, h, l, c, v]`: `[10,11,9,10,100] [10,12,10,11,200] [11,13,11,12,100] [12,13,10,11,300] [11,12,9,10,100] [10,11,8,9,200] [9,10,8,10,100] [10,12,10,12,400] [12,14,12,13,100] [13,15,12,14,200] [14,14,11,12,300] [12,13,11,13,100]`. Expected, `toBeCloseTo(…, 3)`, `null` shown as `–`:

| Call | Expected |
| --- | --- |
| `sma(closes, 3)` | –, –, 11, 11.3333, 11, 10, 9.6667, 10.3333, 11.6667, 13, 13, 13 |
| `ema(closes, 3)` | –, –, 11, 11, 10.5, 9.75, 9.875, 10.9375, 11.9688, 12.9844, 12.4922, 12.7461 |
| `cci(candles, 5)` | – ×4, −65.2174, −126.4368, −78.7037, 83.3333, 129.6296, 97.2222, 20.8333, −20.8333 |
| `atr(candles, 3)` | –, –, 2, 2.3333, 2.5556, 2.7037, 2.4691, 2.3128, 2.2085, 2.4723, 2.6482, 2.4321 |
| `anchoredVwap(candles, 8)` | – ×8, 13, 13.4444, 12.8889, 12.8095 |

  Also: `sma([1, 2], 3)` is all `null`; `cci` of five identical candles is `null`; `anchoredVwap` with all volumes 0 is all `null`; `sessionVwap` of two sessions of two bars restarts (the third value equals the third bar's typical price); `sampleAtBarEnds` gives an hourly bar at 14:30 UTC the value of the 5-minute bar at 15:25, and `null` to an hourly bar older than every fine bar; `weeklyOnDaily` gives the days of week 3 the value of week 2, and `null` for the days of the first week; `slopePctPerMonth` is `null` when either end is `null`.
- [ ] **Step 2:** Run: fails. Implement. Run: passes. Commit: `feat: technical indicators`.

## Workstream C: Structure

### Task 7: Pivots and levels

**Files:** Create `src/technical/pivots.ts`, `src/technical/levels.ts`; Tests beside them.

**Interfaces — Produces:**

```ts
export function findPivots(candles: Candle[], strength: number, lookback?: number): Pivot[];   // oldest first; lookback in bars from the end
export interface LevelContext { lastClose: number; atr: number; lastIndex: number; maxPerSide?: number; maxDistancePct?: number; }
export function findLevels(pivots: Pivot[], ctx: LevelContext): Level[];   // sorted by price, highest first
export function manualLevel(price: number, lastClose: number, markId: number): Level;   // low = high = price, no touches, score 0
export function hideLevels(levels: Level[], hiddenPrices: number[]): Level[];   // drops auto levels whose zone holds a hidden price
```

Rules: spec, "Pivots" and "Support and resistance". A pivot high at `i` needs `h[i] > h[j]` for the `strength` bars before and `h[i] ≥ h[j]` for the `strength` bars after; the first and last `strength` bars are never pivots. Level `id` is `auto-<price to 2 decimals>`. Defaults `maxPerSide` 4, `maxDistancePct` 25. A level's kind compares its zone with `lastClose`: `high < lastClose` support, `low > lastClose` resistance, else `atPrice` (kept in addition to the four per side).

- [ ] **Step 1:** Tests for pivots, candles built with highs `[1,2,5,2,1,2,3,2,1,2,6,2,1]` and lows one below: strength 2 → highs at indexes 2, 6, 10 and lows at 4, 8; strength 3 → one high, at index 6, because the first and last 3 bars cannot be pivots; with strength 1, highs `[1,3,3,1]` give one pivot, at index 1; fewer than `2 × strength + 1` bars → `[]`; flat candles → `[]`; `lookback` 5 returns only pivots in the last 5 bars.
- [ ] **Step 2:** Tests for levels with `ctx = { lastClose: 105, atr: 2, lastIndex: 499 }` (tolerance 1): lows at 100.0, 100.4, 99.8 (indexes 100, 300, 480), one high at 110, highs at 120.2 and 119.9 → exactly two levels: resistance `price ≈ 120.05` with 2 touches, support `price ≈ 100.0667`, `low` 99.8, `high` 100.4, 3 touches; the single pivot at 110 gives no level. Score of the support ≈ `0.5^(399/250) + 0.5^(199/250) + 0.5^(19/250)`. Pivots at 100, 100.9, 101.8, 102.7 with tolerance 1 → two levels, because a group may not be wider than 2. A level at 60 is dropped (more than 25% away). Six supports → the four with the highest score. A zone 104.8–105.3 is `atPrice`. `atr: 0.1` uses the 0.5% floor (tolerance 0.525). `hideLevels` with price 100.2 removes the support and keeps a manual level at the same price.
- [ ] **Step 3:** Implement. Commit: `feat: pivots and support and resistance levels`.

### Task 8: Trend lines

**Files:** Create `src/technical/trendlines.ts`; Test beside it.

**Interfaces — Produces:** `findTrendLines(candles: Candle[], pivots: Pivot[], atr: number): TrendLine[]` — at most one `'up'` and one `'down'`.

Rules: spec, "Trend lines". Only pivots in the last 250 bars. A candidate is a pair of same-side pivots at least 10 bars apart with the right slope sign. Valid when every close from the first pivot to the last bar satisfies `close ≥ line − 0.5 × atr` (up) or `close ≤ line + 0.5 × atr` (down), and `|valueNow / lastClose − 1| ≤ 0.15`. Touches: same-side pivots at or after the first pivot within `0.25 × atr` of the line. Best: most touches, then the earlier first pivot. `to` is the line's point on the last bar.

- [ ] **Step 1:** Tests with `fromCloses` and hand-made pivots, `atr = 2`: 60 bars with closes rising from 102 to 126 and low pivots `(10, 100)`, `(30, 110)`, `(50, 120)` → one `'up'` line with 3 touches, `valueNow ≈ 124.5`, `slopePctPerMonth ≈ 0.5 × 21 / 126 × 100`, `from.price` 100; the same with close 100 at index 20 (the line there is 105) → the lines from `(10, 100)` are invalid, and the result runs from `(30, 110)` with 2 touches; falling low pivots only → no `'up'` line; pivots 5 bars apart → none; a valid line whose `valueNow` is 30% under the last close → none; mirrored data gives a `'down'` line; no pivots → `[]`.
- [ ] **Step 2:** Implement. Commit: `feat: trend lines`.

### Task 9: Channel and trend state

**Files:** Create `src/technical/channel.ts`, `src/technical/trend.ts`; Tests beside them.

**Interfaces — Produces:**

```ts
export function fitChannel(candles: Candle[], bars: number, minR2?: number): Channel | null;   // minR2 default 0.5
export function shortTrend(close: number, ema9: number | null, ema21: number | null): TrendState | null;
export function mediumTrend(pivots: Pivot[]): TrendState | null;     // null with fewer than two highs or two lows
export function longTrend(close: number, sma200: number | null, slopePctPerMonth: number | null): TrendState | null;
```

`fitChannel`: least squares of close on bar index over the last `bars` candles; `halfWidth = 2 × sqrt(mean(residual²))`; `r2 = 1 − Σresidual² / Σ(close − mean)²`; `position = (lastClose − (to.mid − halfWidth)) / (2 × halfWidth)`; `slopePctPerMonth = slope × 21 / lastClose × 100`. `null` when there are fewer candles than `bars`, when all closes are equal, or when `r2 < minR2`.

- [ ] **Step 1:** Tests: closes `[10,11,12,13,14,15]`, `bars` 6 → slope 1 a bar (`to.mid − from.mid = 5`), `r2` 1, `halfWidth` 0, `position` is not `NaN` (return 0.5 when `halfWidth` is 0); closes `[10,12,11,13,12,14]` → `from.mid ≈ 10.4286`, `to.mid ≈ 13.5714`, `halfWidth ≈ 1.4343`, `r2 ≈ 0.6914`; the same with `minR2: 0.7` → `null`; 5 candles with `bars` 6 → `null`; equal closes → `null`. Trend: `shortTrend(10, 9, 8)` up, `(7, 8, 9)` down, `(8.5, 9, 8)` sideways, a `null` EMA → `null`; `mediumTrend` with highs 10 then 12 and lows 5 then 6 up, both falling down, mixed sideways; `longTrend(10, 9, 1)` up, `(8, 9, −1)` down, `(10, 9, −1)` sideways.
- [ ] **Step 2:** Implement. Commit: `feat: regression channel and trend states`.

## Workstream D: Chart page

Build against `GET /api/technical/[ticker]`, which answers the sample page until Task 15. Follow the look of `src/ui/stock/ChartPage.tsx` (open page, direction B) and the colour tokens in `app/globals.css`. The design thread is still changing widths and the headline figures: merge the latest `main` before starting and again before opening the pull request.

### Task 10: The chart

**Files:** Create `src/ui/technical/TechnicalChart.tsx`, `src/ui/technical/overlays.ts`, `src/ui/technical/chartModel.ts`; Test `src/ui/technical/chartModel.test.ts`.

**Interfaces — Produces:**

```ts
// overlays.ts
export const OVERLAY_IDS = ['sma200d','sma200w','ema21','ema9','vwapSession','anchoredVwap','levels','trendLines','channel','pivots','volume','cci20'] as const;
export type OverlaySwitch = typeof OVERLAY_IDS[number];
export const OVERLAY_COLORS: Record<OverlaySwitch, string>;
export function overlaysFor(timeframe: Timeframe): OverlaySwitch[];     // which switches exist on a timeframe (spec, "Timeframes")
export const DEFAULT_ON: OverlaySwitch[];                               // all except 'pivots'
// chartModel.ts — pure, tested; TechnicalChart only hands its output to the library
export function buildChartModel(page: TechnicalPageData, on: Set<OverlaySwitch>): ChartModel;
// TechnicalChart.tsx
export function TechnicalChart(props: { page: TechnicalPageData; on: Set<OverlaySwitch>;
  onCandleClick?: (candle: Candle) => void; onHover?: (candle: Candle | null) => void }): JSX.Element;
```

`ChartModel` holds, ready for the library: candle data, one entry per visible line (`id`, `color`, `data` without `null` points, `pane`), volume histogram data coloured `--pos` or `--neg` by the candle, level price lines (`price`, `color`, `title`), level zones (`low`, `high`), trend-line and channel segments as two-point lines, and pivot markers.

Layout: three panes in one chart: price (stretch 6), volume with its 50-bar average (2), CCI with lines at +100 and −100 (2). `createChart` with `layout.attributionLogo: true` (the licence needs it), transparent background, text `--muted`, grid lines `--panel-border`. Candles `--pos` up and `--neg` down. Lines: `LineSeries` with `lastValueVisible: false` and `priceLineVisible: false`. Levels: `series.createPriceLine` on the candle series, dashed, `--pos` for support and `--neg` for resistance, the zone as two fainter lines at `low` and `high`. Trend lines and channel: two-point `LineSeries`; the channel's outer lines dashed. Pivots: `createSeriesMarkers`. First view: the last 250 bars on daily, 120 on 4-hour (60 sessions), 70 on 1-hour (10 sessions) (`timeScale().setVisibleLogicalRange`); the rest scrolls. For `'4h'` and `'1h'`, format the time axis and crosshair in New York time (`localization.timeFormatter` and `timeScale.tickMarkFormatter` with `Intl.DateTimeFormat(…, { timeZone: 'America/New_York' })`). The chart container is `dir="ltr"`. It resizes with a `ResizeObserver`; height 560 px from 768 px up and 420 px below. Create the chart in an effect, remove it on unmount, and update series data when `page` or `on` changes without recreating the chart.

- [ ] **Step 1:** Tests for `buildChartModel` on `samplePage('NVDA', '1d')`: with everything on there is one line per id present in `page.lines` plus one per anchored VWAP, and no `null` values in any line's data; with `ema9` off that line is absent; `levels` off → no price lines; the first up-candle's volume bar has the `--pos` colour; `overlaysFor('1h')` and `overlaysFor('4h')` have `vwapSession` and `anchoredVwap` and not `trendLines`, `channel`, `pivots`, `sma200d` or `sma200w`; `overlaysFor('1d')` has no `vwapSession`; a page with `channel: null` gives no channel segments.
- [ ] **Step 2:** Implement `overlays.ts`, `chartModel.ts`, then `TechnicalChart.tsx`. A render test only checks that the component mounts with `lightweight-charts` mocked (`vi.mock`), since jsdom has no canvas.
- [ ] **Step 3:** `npm run check`. Commit: `feat: technical chart`.

### Task 11: The page around the chart

**Files:** Create `src/ui/technical/TechnicalView.tsx`, `OverlaySwitches.tsx`, `TimeframeTabs.tsx`, `HoverLegend.tsx`, `LevelsList.tsx`, `RulesPanel.tsx`, `ReadoutTable.tsx`, `technicalApi.ts`, `useTechSettings.ts`, `app/technical/[ticker]/page.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`; Tests for `OverlaySwitches`, `LevelsList`, `RulesPanel`, `ReadoutTable`, `technicalApi`. Modify `src/i18n/messages.ts` (`technical.chart`, both languages).

**Interfaces — Consumes:** Task 2's routes; `OverlayHelp` (Task 2 stub); `OpinionCard` from Task 14 is added by Task 15, so leave a `children` slot under the readout. **Produces:** `TechnicalView(props: { ticker: string; timeframe: Timeframe; children?: ReactNode })`; `technicalApi.ts` with `fetchTechnicalPage(ticker, timeframe, settings)`, `fetchMarks`, `addMark`, `removeMark`.

Page, top to bottom: the existing `CompanyHeader` and watchlist button; `TimeframeTabs` (Daily, 4 hours, 1 hour; links made with `technicalPath`); `OverlaySwitches` (one chip per `overlaysFor(timeframe)`, its colour dot, an `OverlayHelp`; state in `localStorage` under `tech.overlays`); `HoverLegend` (date, O H L C, change %, volume and each visible line's value at the hovered candle, the last candle when nothing is hovered); `TechnicalChart`; `Notices`; `ReadoutTable`; `LevelsList`; `RulesPanel`; the source line "Prices: Yahoo Finance, as of <date>" with "session still open" when `asOf.complete` is false.

- `LevelsList`: a row per level, highest price first, with the current price as a row between resistance and support: price, distance from the close in %, touches, date of the last touch, and Hide (adds a `hiddenLevel` mark) or Remove for a manual one. Below it, "Add level" with a price field (adds a `level` mark) and a list of hidden levels with Restore.
- Candle click: a small menu at the candle with "Anchor VWAP here" (adds an `anchor` mark with the candle's `t`), on every timeframe. Custom anchors are listed beside the switches with Remove.
- `RulesPanel`: sensitivity (More 3, Normal 5, Fewer 8) and channel length (3, 6, 12 months for 60, 120, 250), stored by `useTechSettings` in `localStorage` under `tech.settings` and sent as `strength` and `channel`. One sentence under each says what it changes. A change refetches the page.
- `ReadoutTable`: one row per readout figure, with the three trend states as words coloured `--pos`, `--neg` or `--muted`. `null` shows as "not enough history".
- After a mark changes, refetch the page.

- [ ] **Step 1:** Tests: `OverlaySwitches` shows no "VWAP" chip on daily and one on 1-hour, and a click calls `onChange` with the id removed; `LevelsList` on `samplePage` orders rows by price, puts the price row between, and Hide calls `addMark('NVDA', 'hiddenLevel', level.price)`; `RulesPanel` choosing "Fewer" calls `onChange({ pivotStrength: 8, channelBars: 120 })`; `ReadoutTable` renders "not enough history" for a `null` `pctFrom.sma200w`; `fetchTechnicalPage('NVDA', '4h', { pivotStrength: 8, channelBars: 60 })` requests `/api/technical/NVDA?tf=4h&strength=8&channel=60`; the Hebrew render of `TechnicalView` has `dir="ltr"` on the chart container.
- [ ] **Step 2:** Implement, with `'use client'` on the view. `app/technical/[ticker]/page.tsx` reads the ticker with the existing `tickerFromParam` and `tf` with `timeframeFromQuery`.
- [ ] **Step 3:** Open `DATA_MODE=fixtures npm run dev` at 1280 px and 375 px: no sideways scroll of the page, the switch row scrolls on the phone, all three timeframes load, and no control offers a chart finer than one hour. `npm run check`. Commit: `feat: technical stock page`.

## Workstream E: Menu, list and explanations

### Task 12: The Technical link and its list

**Files:** Create `src/ui/shell/NavLinks.tsx`, `src/ui/shell/SectionSwitch.tsx`, `src/ui/technical/TechnicalList.tsx`, `app/technical/page.tsx`; Tests for the three components. Modify `app/layout.tsx`, `src/ui/shell/SearchBox.tsx`, `app/stock/[ticker]/StockView.tsx`, `src/i18n/messages.ts` (`technical.shell`).

The design thread is changing page widths, the watchlist row and the headline figures. Before starting, merge the latest `main`, and take widths and row styles from the code as it then is.

- `NavLinks` (client, uses `usePathname`) replaces the Glossary link in `app/layout.tsx` with two plain text links in the same place and style: Technical → `/technical`, Glossary → `/glossary`. The link of the current screen has `aria-current="page"` and the text colour; the other is `text-muted`. Nothing else in the bar changes: the name still opens the home page, and the search box and language button stay.
- `app/technical/page.tsx` with `TechnicalList`: the watchlist in the same row style as `WatchlistPanel`, from `GET /api/technical/watchlist`: ticker and name, price, day change %, distance from the 200-day SMA, short and long trend as words, CCI. Each row links to `technicalPath(ticker)`. Under 640 px only ticker, price, change and long trend are shown. Empty watchlist: the existing `watchlistEmpty` message.
- `SearchBox`: when the path starts with `/technical`, a chosen result opens `technicalPath(ticker)` instead of `stockPath(ticker)`.
- `SectionSwitch({ ticker, current })`: two plain links, Fundamentals and Technical, for the same ticker, the current one marked like the bar's. Add it to `StockView` under the company header; Task 15 adds it to the technical page.

- [ ] **Step 1:** Tests: with the path mocked to `/technical/NVDA`, the Technical link has `aria-current="page"` and Glossary does not; on `/stock/NVDA` neither has it; `TechnicalList` renders a row from `sampleRows` linking to `/technical/NVDA` and shows "–" for a `null` CCI; `SearchBox` on `/technical` pushes `/technical/AMD`; `SectionSwitch` for NVDA on the fundamentals page links to `/technical/NVDA`; the Hebrew bar shows the Hebrew labels.
- [ ] **Step 2:** Implement. `npm run check`. Commit: `feat: Technical link, list and switch between a stock's two pages`.

### Task 13: Explanations and glossary

**Files:** Create `content/technical/<id>.json` and `content/he/technical/<id>.json` for each `OverlayId` (`sma200d`, `sma200w`, `ema21`, `ema9`, `volumeAvg50`, `cci20`, `vwapSession`, `anchoredVwap`, `levels`, `trendLines`, `channel`, `volume`), `src/explain/technicalContent.ts`, replace `src/ui/technical/help/OverlayHelp.tsx`, create `app/technical/learn/[overlay]/page.tsx`; Tests `content/technical.test.ts`, `OverlayHelp.test.tsx`. Modify `content/glossary.json`, `content/he/glossary.json`.

**Interfaces — Produces:** `loadOverlayContent(id: OverlayId, lang?: Lang): OverlayContent` where each file is `{ "title", "what", "learnMore": { "definition", "calculation", "howToRead", "watchFor", "ourRule" } }`. `what` is one sentence. `ourRule` states this app's exact rule and default from the spec, so the owner can judge the drawing; for plain indicators it gives the length used.

- `OverlayHelp`: a small "?" button that shows `what` in a popover with a "Learn more" link to `/technical/learn/<id>`, a full page in the layout of the fundamentals' Learn more page (`app/stock/[ticker]/[card]/page.tsx`): title, the five parts as headed paragraphs, and a back link.
- Glossary, both languages, same shape as the existing entries: `sma`, `ema`, `vwap`, `anchoredVwap`, `cci`, `atr`, `support`, `resistance`, `trendLine`, `channel`, `pivot`, `candle`, `volume`.
- Writing: plain words for someone learning technical analysis, British or American spelling as in the existing content, no advice to buy or sell. Hebrew is written as Hebrew, not word-for-word; indicator names stay in English letters.

- [ ] **Step 1:** Tests: every `OverlayId` has a file in both languages that the loader's zod schema accepts; every `ourRule` of `levels`, `trendLines` and `channel` contains its default number ("500", "250", "120"); every new glossary id exists in both glossaries; `OverlayHelp` for `cci20` shows the `what` text after a click and a link to `/technical/learn/cci20`.
- [ ] **Step 2:** Write the content and code. `npm run check`. Commit: `feat: explanations for the technical overlays`.

## Workstream F: AI opinion

### Task 14: Prompt, validation and card

**Files:** Create `src/technical/opinion.ts`, `src/ui/technical/OpinionCard.tsx`; Tests beside them. Modify `src/i18n/messages.ts` (`technical.opinion`).

**Interfaces — Consumes:** `Generate`, `GeminiError`, `Prompt` from `@/src/news/gemini`. **Produces:**

```ts
export const OPINION_VERSION = 1;    // raise when the prompt changes
export interface OpinionInput { ticker: string; name: string; asOf: string; sessionComplete: boolean; readout: Readout;
  levels: { kind: Level['kind']; price: number; touches: number; lastTouch: string }[];
  trendLines: { kind: TrendLine['kind']; valueNow: number; touches: number; slopePctPerMonth: number }[];
  channel: { months: number; slopePctPerMonth: number; r2: number; position: number } | null; }
export function opinionInput(page: TechnicalPageData): OpinionInput;       // from a '1d' page; numbers rounded to 2 decimals
export function opinionPrompt(input: OpinionInput, lang: Lang): Prompt;
export function writeOpinion(generate: Generate, input: OpinionInput, lang: Lang, model: string, now: Date): Promise<Opinion>;
export function OpinionCard(props: { ticker: string }): JSX.Element;
```

System text, exactly, with the last sentence switched by language:

> You read the technical state of one US stock for its owner, who is learning technical analysis. You get figures computed from daily candles; you get no chart and no news. Use only these figures and never invent a number. Say what the chart shows: the trend on three horizons, momentum, volume, the nearest support and resistance, and what would change this reading. Give a stance of bullish, neutral or bearish for the technical picture only. Do not tell the reader to buy, sell or hold, and give no price target. Each field is one or two plain sentences. If sessionComplete is false, say the day is not finished. Write in English. / Write in Hebrew, keeping tickers, numbers and indicator names in Latin letters.

The JSON schema asks for `stance` (enum), `summary`, `trend`, `momentum`, `volume`, `levels`, `watchFor`, all required strings. `writeOpinion` validates the answer with zod, trims the strings, and throws `GeminiError('Gemini gave no usable answer.')` on a wrong shape.

`OpinionCard`: a button "Ask AI for a technical reading". After the answer: the stance as a coloured word, the summary, the five lines with their labels, "Written by <model> from the figures above, <time>. Not advice.", and "Ask again". States: loading, no key (the server answers 503 `{ error: 'no_gemini_key' }` → "Add GEMINI_API_KEY to .env.local"), and an error with its message. It posts `{ lang }` to `/api/technical/<ticker>/opinion`.

- [ ] **Step 1:** Tests: `opinionInput(samplePage('NVDA', '1d'))` has no `candles` key anywhere and no number with more than 2 decimals; `opinionPrompt(…, 'he').system` ends with the Hebrew sentence and `.schema` lists the seven required fields; `writeOpinion` with a `generate` returning a valid object gives an `Opinion` with `lang`, `model`, `asOfT` and `createdAt` set; with `stance: 'buy'` it throws `GeminiError`; `OpinionCard` shows the button first, the summary after a mocked answer, and the key message on 503 `no_gemini_key`.
- [ ] **Step 2:** Implement. `npm run check`. Commit: `feat: AI technical reading`.

---

# Stage T2: Integration (one worker, after A–F are merged)

### Task 15: The real page

**Files:** Create `src/technical/readout.ts`, `src/store/marks.ts`; replace `src/server/technical.ts`; Tests `src/technical/readout.test.ts`, `src/store/marks.test.ts`, `src/server/technical.test.ts`. Modify `src/store/db.ts`, the four routes, `app/technical/[ticker]/page.tsx`, `src/server/live.ts`.

- `db.ts`: `CREATE TABLE IF NOT EXISTS technical_marks (id INTEGER PRIMARY KEY AUTOINCREMENT, ticker TEXT NOT NULL, kind TEXT NOT NULL, value REAL NOT NULL, UNIQUE (ticker, kind, value))`. `marks.ts`: `listMarks`, `addMark`, `removeMark` on it.
- `live.ts`: add `candleSources: CandleSource[]` to `LiveDeps`: Yahoo, then Twelve Data when `TWELVEDATA_API_KEY` is set.
- `buildReadout(daily, lines, levels, channel, avwaps, pivots, complete): Readout`. When `complete` is false, `relVolume` and `cci` come from the bar before the last. `emaCross.barsSince` counts bars since EMA 9 and EMA 21 last changed order. 52-week figures use the last 252 bars.
- `getTechnicalPage(ticker, timeframe, settings, deps?)`:
  1. Find the name with the existing `findTicker`; a ticker Yahoo knows but the SEC list lacks uses the ticker as its name.
  2. `loadCandles(…, '1d', …)`; `null` → `TechnicalNotFoundError`; `CandlesUnavailableError` → `UpstreamUnavailableError('upstream_unavailable')`. For `'4h'` and `'1h'` also load the `'1h'` candles, which must succeed, and the `'5m'` candles, which may fail without failing the page.
  3. On all daily candles: indicators, weekly candles and `sma200w` spread with `weeklyOnDaily`, `atr(14)`, pivots with `settings.pivotStrength` over 500 bars, levels (then `hideLevels` and the manual ones), trend lines, `fitChannel(settings.channelBars)`, anchored VWAPs, readout.
  4. Anchors: `ytd` the first bar of the last bar's year; `high52w` and `low52w` the bars of the highest high and lowest low in the last 252; `earnings` the first bar after the latest 8-K with item 2.02 when it was accepted at or after 16:00 New York, else the bar of that day (read from the SEC submissions the news code already fetches; leave it out when there is none or the SEC does not answer); `custom` from marks.
  5. Shape by timeframe (spec, "Timeframes"): daily returns the last 1,260 candles and the matching tail of each line. `'1h'` returns the hourly candles and `'4h'` returns `aggregateFourHour` of them, each with EMA 9 and 21, volume average and CCI computed on its own candles, and `vwapSession`: `sessionVwap` of the 5-minute candles sampled with `sampleAtBarEnds` where they exist, and of the hourly candles before that. Anchored VWAPs on these two are computed from the hourly candles, for anchors inside them, and sampled the same way for `'4h'`. Levels are returned on every timeframe; pivots, trend lines and the channel on daily only.
  6. Notices: stale candles ("Prices could not be updated. Showing those of <date>."), fewer than 200 daily bars, fewer than 200 weeks ("The 200-week average needs 200 weeks of trading; this stock has <n>."), Twelve Data in use. Add Hebrew for each in `src/i18n/notes.ts`.
- `listTechnicalRows`: for each watchlist ticker, daily candles through `loadCandles`, one after another; a ticker that fails gives a row of `null`s.
- `getOpinion(ticker, lang)`: no key → an error the route turns into 503 `no_gemini_key`. The stored opinion is reused when its key matches `[OPINION_VERSION, ticker, lang, asOf.t, asOf.complete]` (cache source `'opinion'`); otherwise `writeOpinion` and store.
- Page: put `SectionSwitch` under the header and `<OpinionCard>` in `TechnicalView`'s slot. In `DATA_MODE=fixtures` the server functions keep answering the samples.

- [ ] **Step 1:** Tests with fake sources over `syntheticDaily()` and an in-memory database: the daily page passes `technicalPageDataSchema`, has 1,260 candles, every line as long as the candles, `sma200w` not `null` on the last bar, at most 9 levels, and `source: 'yahoo'`; with `syntheticDaily(547)` every `sma200w` point is `null`, `readout.pctFrom.sma200w` is `null`, `trend.long` is set, and the weeks notice is present; with 30 bars the page still builds with no levels, lines or channel; the `'4h'` page's candles equal `aggregateFourHour` of the hourly ones; the `'1h'` page has `vwapSession` and no `trendLines`, its VWAP on a bar covered by 5-minute candles equals the 5-minute session VWAP at that bar's end, and it still builds from hourly candles alone when the 5-minute source fails; a failing hourly source with a working daily one fails only the 1-hour pages; an `anchor` mark gives a `custom` anchored VWAP starting at that bar, a `level` mark a manual level, a `hiddenLevel` mark removes the auto level at that price; a source returning `null` → `TechnicalNotFoundError`; all sources failing with stored candles → a stale notice; `now` inside the session → `asOf.complete` false and `relVolume` computed from the previous bar; `strength` 8 gives no more pivots than strength 3; `getOpinion` twice with the same last bar calls `generate` once.
- [ ] **Step 2:** Implement. Route tests: 404 for an unknown ticker, 503 `no_gemini_key`, `POST` then `DELETE` of a mark. `npm run check`. Commit: `feat: technical page on live candles`.

### Task 16: Live check and documents

**Files:** Modify `scripts/live-check.ts`, `README.md`, `docs/STATUS.md`.

- [ ] **Step 1:** `live-check` prints, for each sample ticker, one line from the live daily page: bars, first and last date, source, close, the four `pctFrom` values, levels found, trend lines, channel R², and notices. It also fetches NVDA once from Node directly with each configured source and prints whether it answered, since Yahoo was tested only from a browser.
- [ ] **Step 2:** Ask the owner to run `npm run live-check` on the Mac, or run it through Remote Control if they allow it. Compare NVDA's 200-day SMA, 21 EMA and CCI(20) with any public chart and note the difference in `docs/STATUS.md`. If Yahoo refuses requests from Node, record it there and tell the owner the Twelve Data key is needed.
- [ ] **Step 3:** README: the Technical screen, the new key, where the rules live (`src/technical/`), and how to change a default (the constants at the top of each file). STATUS: what works, what was not verified, known limits (holidays are not known to the refresh rule; anchored VWAP on daily bars differs slightly from a minute-based one; no pre-market data). `npm run check`. Commit: `docs: technical screen`.
