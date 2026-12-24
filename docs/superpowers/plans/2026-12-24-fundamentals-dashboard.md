# Fundamentals Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A local web dashboard that shows the fundamentals of any US-listed stock as quarterly charts, each with a plain-English explanation.

**Architecture:** One Next.js app. Source adapters (SEC, Alpha Vantage, Finnhub, hand-maintained files) return raw facts in one shape; the metrics layer turns them into single-quarter and annual series with growth, margins and TTM; one server function assembles a `CompanyPageData` object per ticker; the interface renders only that object plus content files. The `CompanyPageData` contract and six sample page files are created first, so every workstream builds against them without waiting for the others or for API keys.

**Tech Stack:** Node 20+, Next.js 15 (App Router) + React + TypeScript (strict), Tailwind CSS, Recharts, better-sqlite3, zod, Vitest + @testing-library/react.

**Spec:** `docs/superpowers/specs/2026-12-24-fundamentals-dashboard-design.md`. Read it before starting any task.

## How this plan is executed

| Workstream | Tasks | Depends on | Owns (only this workstream edits these) |
| --- | --- | --- | --- |
| **S0 Foundation** | 1, 2, 3 | nothing | everything it creates, until merged |
| **A SEC + metrics** | 4, 5, 6 | S0 merged | `src/sources/sec/`, `src/metrics/` |
| **B Providers + storage** | 7, 8, 9 | S0 merged | `src/sources/alphavantage/`, `src/sources/finnhub/`, `src/sources/manual/`, `src/store/`, `data/` |
| **C Interface shell** | 10 | S0 merged | `app/` (except `app/api/`), `src/ui/shell/` |
| **D Tiles and chart cards** | 11, 12 | S0 merged | `src/ui/stock/` |
| **E Explanations** | 13, 14 | S0 merged | `src/explain/`, `src/ui/explain/`, `content/` |
| **S2 Integration** | 15, 16 | A, B, C, D, E merged | `src/server/`, `app/api/`, `scripts/` |

A, B, C, D and E run in parallel. Each workstream works on its own branch, opens a pull request, and merges to `main` once `npm run check` passes (the owner allowed merging without review). No workstream edits `src/contract/` after S0; if the contract is wrong, stop and report rather than change it.

No API keys exist at build time. Nothing in S0 or A–E may require a key or a live network call in tests. Live checks happen in S2 and are skipped, with a printed notice, when a key is absent.

## Global Constraints

- All interface text and explanations are in English.
- Quarterly view is the default; 5 years (20 quarters) of history; annual toggle; range selector 5Y / 3Y / 1Y.
- Every number shows its QoQ and YoY change. For percent-unit metrics the change is in percentage points.
- Missing data is `null` and renders as missing. Never substitute zero.
- Every data point carries its `source`; every card states its source.
- Explanations describe; they never advise buying or selling. No AI calls in version 1.
- Free data only. No request to any host other than `data.sec.gov`, `www.sec.gov`, `www.alphavantage.co`, `finnhub.io`.
- SEC requests send header `User-Agent: <SEC_CONTACT>` from `.env.local` and stay under 10 requests per second.
- Alpha Vantage is called only when a foreign filer's page is opened and its stored data is older than 7 days. The watchlist never calls it.
- SEC data for a company is refreshed at most once per 24 hours.
- Secrets live in `.env.local` (git-ignored): `SEC_CONTACT`, `ALPHAVANTAGE_API_KEY`, `FINNHUB_API_KEY`. `.env.example` lists them empty.
- One command starts the app: `npm run dev` (binds `0.0.0.0:3000` so a phone on the same Wi-Fi can open it). Target machine is a Mac; nothing may be OS-specific.
- Dark, clean look (direction C): headline tiles on top, chart cards in two columns on desktop, one column under 768 px.
- `npm run check` = `tsc --noEmit && eslint . && vitest run`. It must pass before every merge.
- Commit after every task step that says "Commit". Never commit `.env.local` or `data/app.db`.

## Review Focus

1. **Stock splits** (NVDA 4:1 on 2021-07-20, 10:1 on 2024-06-10): EPS and share charts must not show false cliffs. Test in Task 6.
2. **Fiscal years that are not calendar years** (NVDA ends late January, MSFT ends June 30): quarters must be labelled by fiscal year and also show calendar months. Test in Task 5.
3. **A company that renames a concept mid-history** (NVDA revenue under two concept names): the series must be continuous. Test in Task 4.
4. **A metric the company does not report** (SNOW has no inventory) and **negative values** (SNOW net income, negative FCF): card hidden and listed as not reported; negative bars render below zero; P/E is `null`, not negative. Tests in Tasks 6 and 12.
5. **A foreign filer with short history and a non-dollar reporter** (NBIS from 2024 Q3; TSM in TWD): fewer than 5 periods must not break YoY (it is `null`), the valuation card is hidden for TSM, and an unknown ticker returns a clear "not found" page, not a crash. Tests in Tasks 9, 12 and 15.

---

## File map

```
app/                                  C   pages (layout, home, stock/[ticker], glossary)
app/api/company/[ticker]/route.ts     S0 stub -> S2
app/api/search/route.ts               S0 stub -> S2
app/api/watchlist/route.ts            S0 stub -> S2
src/contract/types.ts                 S0  the page data contract (TypeScript)
src/contract/schema.ts                S0  zod schema of the same contract
src/contract/ids.ts                   S0  MetricId, CardId, TileId lists and card definitions
src/contract/format.ts                S0  number/percent/period formatting helpers
src/server/company.ts                 S0 stub -> S2   getCompanyPage(ticker)
src/server/search.ts                  S0 stub -> S2   searchCompanies(q)
src/server/watchlist.ts               S0 stub -> S2   list/add/remove
src/sources/types.ts                  S0  RawFact, StatementSource, PriceSource
src/sources/sec/                      A
src/metrics/                          A   periods.ts, derive.ts, compute.ts, splits.ts, valuation.ts
src/sources/alphavantage/             B
src/sources/finnhub/                  B
src/sources/manual/                   B
src/store/                            B   db.ts, cache.ts, tickers.ts, watchlist.ts, overrides.ts
data/overrides.json                   B
data/manual-quarters/NBIS.json        B
src/ui/shell/                         C   SearchBox, WatchlistPanel, ViewControls, Notices
src/ui/stock/                         D   Tiles, ChartCard, CardGrid, charts/*
src/explain/                          E   index.ts, sentences.ts, content loader
src/ui/explain/                       E   ExplanationBlock, Term
content/cards/*.json, content/glossary.json   E
fixtures/pages/<TICKER>.json          S0  sample CompanyPageData (generated)
fixtures/sec/<TICKER>.json            S0  recorded companyfacts, trimmed
fixtures/alphavantage/, fixtures/finnhub/     B  recorded-shape samples
scripts/make-sample-pages.ts          S0
scripts/record-sec.ts                 S0
```

---

# Stage S0: Foundation (one worker, sequential)

### Task 1: Project skeleton

**Files:** Create `package.json`, `tsconfig.json`, `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `vitest.setup.ts`, `eslint.config.mjs`, `.gitignore`, `.env.example`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `README.md` (replace).

**Interfaces — Produces:** scripts `dev` (`next dev -H 0.0.0.0 -p 3000`), `build`, `start` (`next start -H 0.0.0.0 -p 3000`), `test` (`vitest run`), `check`, `fixtures:pages` (`tsx scripts/make-sample-pages.ts`), `fixtures:sec` (`tsx scripts/record-sec.ts`). Path alias `@/*` → repo root (`@/src/...`, `@/fixtures/...`, `@/content/...`). Vitest environment `jsdom`, globals on, `@testing-library/jest-dom` loaded in `vitest.setup.ts`. `resolveJsonModule` on.

- [ ] **Step 1:** Scaffold with `npx create-next-app@latest . --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm` (answer prompts non-interactively; keep the existing `docs/`). Add dev dependencies `vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event tsx` and dependencies `zod recharts better-sqlite3` plus `@types/better-sqlite3`.
- [ ] **Step 2:** Set the scripts above. `.gitignore` adds `.env.local`, `data/app.db*`, `.next`, `node_modules`. `.env.example` lists the three variables empty.
- [ ] **Step 3:** Tailwind dark theme tokens in `app/globals.css` as CSS variables, used by every component: `--bg #0b0f17`, `--panel #131a26`, `--panel-border #1f2a3a`, `--text #e6edf7`, `--muted #8b98ad`, `--accent #5b9dff`, `--accent-2 #a78bfa`, `--accent-3 #34d399`, `--pos #34d399`, `--neg #f87171`, `--warn #fbbf24`. `html` has class `dark`; body uses `--bg` and `--text`; font is the system UI stack; numbers use `font-variant-numeric: tabular-nums`.
- [ ] **Step 4:** Write `app/smoke.test.tsx` rendering `<Home />` from `app/page.tsx` and asserting `screen.getByRole('heading', { name: 'Fundamentals' })`. Run `npm run check`. Expected: PASS.
- [ ] **Step 5:** README: what it is, `cp .env.example .env.local`, `npm install`, `npm run dev`, open `http://localhost:3000` (phone: `http://<mac-ip>:3000`). Commit: `chore: project skeleton`.

### Task 2: The contract

**Files:** Create `src/contract/ids.ts`, `src/contract/types.ts`, `src/contract/schema.ts`, `src/contract/format.ts`, `src/sources/types.ts`; Test `src/contract/schema.test.ts`, `src/contract/format.test.ts`.

**Interfaces — Produces** (exact; every other task imports these):

```ts
// src/contract/ids.ts
export const BASE_METRICS = ['revenue','costOfRevenue','grossProfit','operatingIncome','netIncome',
  'epsDiluted','sharesDiluted','operatingCashFlow','capex','rnd','sbc','cash',
  'shortTermInvestments','totalDebt','inventory'] as const;
export const DERIVED_METRICS = ['freeCashFlow','revenueGrowthYoY','revenueGrowthQoQ','grossMargin',
  'operatingMargin','netMargin','fcfMargin','capexPctRevenue','rndPctRevenue','sbcPctRevenue',
  'cashAndInvestments','inventoryGrowthYoY','pe','ps','pfcf'] as const;
export type BaseMetricId = typeof BASE_METRICS[number];
export type MetricId = BaseMetricId | typeof DERIVED_METRICS[number];
export const CARD_IDS = ['revenue','revenueGrowth','margins','earnings','freeCashFlow','capex',
  'rnd','sbc','cashDebt','shares','inventory','valuation'] as const;      // display order
export type CardId = typeof CARD_IDS[number];
export const TILE_IDS = ['revenue','revenueGrowthYoY','grossMargin','operatingMargin',
  'freeCashFlow','epsDiluted'] as const;                                   // display order
export type TileId = typeof TILE_IDS[number];
export type Unit = 'currency' | 'percent' | 'perShare' | 'shares' | 'ratio';
export type ChartKind = 'bar' | 'line';
export interface CardDef { id: CardId; title: string;
  series: { metric: MetricId; kind: ChartKind; axis: 'left' | 'right' }[]; }
export const CARD_DEFS: Record<CardId, CardDef>;
export const METRIC_UNITS: Record<MetricId, Unit>;
export const METRIC_LABELS: Record<MetricId, string>;
```

`CARD_DEFS` values (title; series as `metric kind axis`):

| id | title | series |
| --- | --- | --- |
| revenue | Revenue | revenue bar left |
| revenueGrowth | Revenue growth | revenueGrowthYoY line left; revenueGrowthQoQ line left |
| margins | Margins | grossMargin line left; operatingMargin line left; netMargin line left |
| earnings | Net income and EPS | netIncome bar left; epsDiluted line right |
| freeCashFlow | Free cash flow | freeCashFlow bar left; fcfMargin line right |
| capex | Capex | capex bar left; capexPctRevenue line right |
| rnd | R&D | rnd bar left; rndPctRevenue line right |
| sbc | Stock-based compensation | sbc bar left; sbcPctRevenue line right |
| cashDebt | Cash vs debt | cashAndInvestments bar left; totalDebt bar left |
| shares | Shares outstanding | sharesDiluted bar left |
| inventory | Inventory | inventory bar left; inventoryGrowthYoY line right; revenueGrowthYoY line right |
| valuation | Valuation | pe bar left; ps bar left; pfcf bar left |

Units: `currency` for revenue, costOfRevenue, grossProfit, operatingIncome, netIncome, operatingCashFlow, capex, rnd, sbc, cash, shortTermInvestments, totalDebt, inventory, freeCashFlow, cashAndInvestments; `perShare` epsDiluted; `shares` sharesDiluted; `ratio` pe, ps, pfcf; `percent` everything else. Percent values are fractions (0.256 = 25.6%). `capex` is stored positive.

```ts
// src/contract/types.ts
export type SourceId = 'sec' | 'alphavantage' | 'finnhub' | 'manual' | 'computed' | 'sample';
export type CompanyType = 'hyperscaler' | 'semiconductor' | 'software' | 'other';
export type PointFlag = 'derived' | 'splitAdjusted' | 'possibleSplit';
export interface Period {
  key: string;                 // 'FY2027-Q3' or 'FY2026'
  fiscalYear: number;          // named for the calendar year in which the fiscal year ends
  fiscalQuarter: 1 | 2 | 3 | 4 | null;   // null for an annual period
  label: string;               // 'Q3 FY27' or 'FY26'
  start: string; end: string;  // ISO dates
  calendarLabel: string;       // 'Aug–Oct 2026' or 'Feb 2025–Jan 2026'
}
export interface DataPoint {
  period: string;              // Period.key
  value: number | null;
  qoq: number | null;          // vs previous period; null in annual view
  yoy: number | null;          // vs same quarter a year earlier, or previous year in annual view
  source: SourceId;
  flags?: PointFlag[];
}
export interface Series { metric: MetricId; unit: Unit; changeUnit: 'pct' | 'pp'; points: DataPoint[]; }
export type CardStatus = 'ok' | 'partial' | 'notReported' | 'unavailable';
export interface CardData { id: CardId; status: CardStatus; series: Series[]; note?: string; sourceLabel: string; }
export interface Tile { id: TileId; metric: MetricId; unit: Unit; changeUnit: 'pct' | 'pp';
  value: number | null; qoq: number | null; yoy: number | null; period: string; }
export interface ViewData { periods: Period[]; tiles: Tile[]; cards: CardData[]; }   // periods oldest first
export interface Notice { level: 'info' | 'warn'; text: string; }
export interface CompanyPageData {
  company: { ticker: string; name: string; cik: string; currency: string; companyType: CompanyType;
             fiscalYearEndMonth: number; isForeignFiler: boolean; };
  price: { value: number; currency: string; asOf: string; source: SourceId } | null;
  quarterly: ViewData;
  annual: ViewData;
  notices: Notice[];
  fetchedAt: string;           // ISO timestamp
}
export interface SearchResult { ticker: string; name: string; }
export interface WatchlistItem { ticker: string; name: string; price: number | null; revenueGrowthYoY: number | null; }
```

Rules the contract fixes: `cards` always has all 12 entries in `CARD_IDS` order; `tiles` always has all 6 in `TILE_IDS` order; every `Series.points` has exactly one point per entry in `periods`, same order; `changeUnit` is `'pp'` when `unit` is `'percent'`, else `'pct'`; `notReported` and `unavailable` cards keep their series with all values `null`.

```ts
// src/sources/types.ts
export interface CompanyRef { ticker: string; cik: string; }
export interface RawFact {
  metric: BaseMetricId;
  start: string | null;        // null for point-in-time (balance sheet) facts
  end: string;
  value: number;
  currency: string | null;     // 'USD', 'TWD', … ; null for share counts
  form: string;                // '10-Q', '10-K', '20-F', '6-K', 'AV', 'manual'
  filed: string;               // ISO date
  source: SourceId;
}
export interface StatementSource { id: SourceId; fetchFacts(company: CompanyRef): Promise<RawFact[]>; }
export interface PriceQuote { value: number; currency: string; asOf: string; source: SourceId; }
export interface PriceSource { id: SourceId; fetchQuote(ticker: string): Promise<PriceQuote | null>; }
```

```ts
// src/contract/schema.ts
export const companyPageDataSchema: z.ZodType<CompanyPageData>;   // also enforces the "rules the contract fixes"
// src/contract/format.ts
export function formatValue(value: number | null, unit: Unit, currency?: string): string;
export function formatChange(change: number | null, changeUnit: 'pct' | 'pp'): string;
```

- [ ] **Step 1: Write failing tests.** `format.test.ts`:

```ts
expect(formatValue(115_844_000_000, 'currency', 'USD')).toBe('$115.8B');
expect(formatValue(529_800_000, 'currency', 'USD')).toBe('$529.8M');
expect(formatValue(-1_250_000, 'currency', 'USD')).toBe('-$1.3M');
expect(formatValue(2_500_000_000, 'currency', 'TWD')).toBe('TWD 2.5B');
expect(formatValue(0.7345, 'percent')).toBe('73.5%');
expect(formatValue(1.3, 'perShare', 'USD')).toBe('$1.30');
expect(formatValue(24_400_000_000, 'shares')).toBe('24.40B');
expect(formatValue(41.26, 'ratio')).toBe('41.3x');
expect(formatValue(null, 'currency', 'USD')).toBe('—');
expect(formatChange(0.1834, 'pct')).toBe('+18.3%');
expect(formatChange(-0.021, 'pp')).toBe('-2.1 pp');
expect(formatChange(null, 'pct')).toBe('—');
```

`schema.test.ts`: a minimal valid object parses; an object whose `cards` has 11 entries fails; a series with fewer points than `periods` fails; a percent series with `changeUnit: 'pct'` fails.

- [ ] **Step 2:** Run `npx vitest run src/contract`. Expected: FAIL (modules missing).
- [ ] **Step 3:** Implement the five files exactly as specified above.
- [ ] **Step 4:** Run `npx vitest run src/contract`. Expected: PASS. Commit: `feat: page data contract`.

### Task 3: Sample pages, recorded SEC files, stub server and placeholders

**Files:** Create `scripts/make-sample-pages.ts`, `scripts/record-sec.ts`, `fixtures/pages/{NVDA,MSFT,AMD,SNOW,NBIS,TSM}.json`, `fixtures/sec/{NVDA,MSFT,AMD,SNOW,NBIS,TSM}.json`, `fixtures/index.ts`, `src/server/company.ts`, `src/server/search.ts`, `src/server/watchlist.ts`, `app/api/company/[ticker]/route.ts`, `app/api/search/route.ts`, `app/api/watchlist/route.ts`, placeholder `src/ui/stock/Tiles.tsx`, `src/ui/stock/CardGrid.tsx`, `src/explain/index.ts`, `src/ui/explain/ExplanationBlock.tsx`, `src/ui/explain/Term.tsx`, `content/glossary.json` (contents `[]`; workstream E fills it); Test `fixtures/fixtures.test.ts`, `src/server/company.test.ts`.

**Interfaces — Produces:**

```ts
// fixtures/index.ts
export const SAMPLE_TICKERS = ['NVDA','MSFT','AMD','SNOW','NBIS','TSM'] as const;
export function loadSamplePage(ticker: string): CompanyPageData | null;
// src/server/company.ts
export class CompanyNotFoundError extends Error {}
export async function getCompanyPage(ticker: string): Promise<CompanyPageData>;   // throws CompanyNotFoundError
// src/server/search.ts
export async function searchCompanies(q: string): Promise<SearchResult[]>;         // max 8
// src/server/watchlist.ts
export async function listWatchlist(): Promise<WatchlistItem[]>;
export async function addToWatchlist(ticker: string): Promise<void>;
export async function removeFromWatchlist(ticker: string): Promise<void>;
```

HTTP: `GET /api/company/NVDA` → 200 `CompanyPageData` | 404 `{error:'not_found'}`; `GET /api/search?q=nv` → `SearchResult[]`; `GET /api/watchlist` → `WatchlistItem[]`; `POST /api/watchlist {ticker}` → 204; `DELETE /api/watchlist?ticker=NVDA` → 204. Tickers are case-insensitive, upper-cased on entry.

Placeholders other workstreams fill in (signatures are final; S0 bodies render a labelled empty box):

```tsx
// src/ui/stock/Tiles.tsx        (D)   'use client'
export function Tiles(props: { tiles: Tile[]; periods: Period[]; currency: string }): JSX.Element;
// src/ui/stock/CardGrid.tsx     (D)   'use client'
export function CardGrid(props: { page: CompanyPageData; view: 'quarterly' | 'annual'; range: 20 | 12 | 4 }): JSX.Element;
// src/explain/index.ts          (E)
export interface Explanation { what: string; thisPeriod: string | null; learnMore: { heading: string; body: string }[]; typeNote: string | null; }
export function getExplanation(card: CardData, periods: Period[], company: CompanyPageData['company'], view: 'quarterly' | 'annual'): Explanation;
// src/ui/explain/ExplanationBlock.tsx (E)  'use client'
export function ExplanationBlock(props: { explanation: Explanation }): JSX.Element;
// src/ui/explain/Term.tsx       (E)   'use client'
export function Term(props: { id: string; children: React.ReactNode }): JSX.Element;
```

`range` is the number of periods shown in quarterly view (5Y=20, 3Y=12, 1Y=4); in annual view the same setting shows 5, 3 or 2 years.

Sample page profiles (`make-sample-pages.ts` is deterministic: a seeded generator, no network; `source: 'sample'`, `sourceLabel: 'Sample data'`; it computes qoq/yoy/margins itself so the numbers are internally consistent):

| Ticker | Name | FY end month | Currency | Type | Quarters | Special |
| --- | --- | --- | --- | --- | --- | --- |
| NVDA | NVIDIA Corp | 1 | USD | semiconductor | 20, latest `FY2027-Q3` ending 2026-10-25, revenue 115,844,000,000 | all cards `ok`; two `shares`/`earnings` points flagged `splitAdjusted` |
| MSFT | Microsoft Corp | 6 | USD | hyperscaler | 20, latest `FY2027-Q1` ending 2026-09-30 | all `ok` |
| AMD | Advanced Micro Devices | 12 | USD | semiconductor | 20, latest `FY2026-Q3` ending 2026-09-26 | all `ok`; one quarter with negative net income |
| SNOW | Snowflake Inc | 1 | USD | software | 20, latest `FY2027-Q3` ending 2026-10-31 | `inventory` is `notReported`; net income negative throughout; `pe` null |
| NBIS | Nebius Group N.V. | 12 | USD | hyperscaler | 9, `FY2024-Q3` … `FY2026-Q3`, latest revenue 980,800,000 | `isForeignFiler: true`; first 4 quarters have `yoy: null`; annual view has FY2024 (117,500,000) and FY2025 (529,800,000); notice `Figures before the mid-2024 separation from Yandex describe a different business and are hidden.`; `inventory` `notReported` |
| TSM | Taiwan Semiconductor | 12 | TWD | semiconductor | 20, latest `FY2026-Q3` | `isForeignFiler: true`; `valuation` is `unavailable` with note `Valuation is hidden for companies that do not report in US dollars.` |

For all six, `price` is `null` except NVDA and MSFT (any plausible value, `source: 'sample'`); when `price` is `null` and the company reports in USD, `valuation` is `unavailable` with note `Add a Finnhub API key to see valuation.`

`record-sec.ts`: for each sample ticker fetch `https://data.sec.gov/api/xbrl/companyfacts/CIK<10 digits>.json` (CIKs: NVDA 1045810, MSFT 789019, AMD 2488, SNOW 1640147, NBIS 1513845, TSM 1046179) with a `User-Agent` from `SEC_CONTACT` (fall back to `stocks-dashboard-dev admin@localhost`), keep only the `us-gaap` and `ifrs-full` concepts listed in Task 4's mapping plus `dei`, keep only facts with `end >= 2019-01-01`, and write `fixtures/sec/<TICKER>.json` (target under 600 KB each). Run it once and commit the output. If the network refuses, commit the script, note it in the pull request, and let workstream A run it.

- [ ] **Step 1: Write failing tests.** `fixtures.test.ts`: for each of `SAMPLE_TICKERS`, `companyPageDataSchema.parse(loadSamplePage(t))` succeeds; NBIS quarterly `periods.length === 9` and `periods[0].key === 'FY2024-Q3'`; NVDA latest revenue point value `115_844_000_000` and period `calendarLabel === 'Aug–Oct 2026'`; SNOW inventory card `status === 'notReported'`; TSM valuation card `status === 'unavailable'`. `company.test.ts`: `getCompanyPage('nvda')` resolves with `company.ticker === 'NVDA'`; `getCompanyPage('ZZZZ')` rejects with `CompanyNotFoundError`; `searchCompanies('nv')` includes `{ticker:'NVDA', name:'NVIDIA Corp'}`.
- [ ] **Step 2:** Run `npx vitest run fixtures src/server`. Expected: FAIL.
- [ ] **Step 3:** Implement the generator, run `npm run fixtures:pages`, implement `fixtures/index.ts`, the three stub server modules (company: sample pages; search: the six samples by ticker prefix or name substring; watchlist: in-memory `Set` seeded with `NVDA`, `NBIS`), the three route handlers, and the five placeholders. Run `npm run fixtures:sec`.
- [ ] **Step 4:** Run `npm run check`. Expected: PASS. Start `npm run dev` and confirm `curl -s localhost:3000/api/company/NBIS | head -c 200` returns JSON.
- [ ] **Step 5:** Commit: `feat: sample pages, recorded SEC data, stub API`. Open the pull request, merge to `main`. **S0 is done; A–E may start.**

---

# Workstream A: SEC adapter and metrics

### Task 4: SEC adapter

**Files:** Create `src/sources/sec/concepts.ts`, `src/sources/sec/parse.ts`, `src/sources/sec/client.ts`, `src/sources/sec/index.ts`; Test `src/sources/sec/parse.test.ts`.

**Interfaces — Consumes:** `RawFact`, `StatementSource`, `CompanyRef`, `fixtures/sec/*.json`. **Produces:**

```ts
export const SEC_CONCEPTS: Record<BaseMetricId, string[]>;                 // ordered, first match per period wins
export function parseCompanyFacts(json: unknown): RawFact[];               // pure
export function createSecSource(fetchJson?: (url: string) => Promise<unknown>): StatementSource;
```

Concept lists (taxonomy `us-gaap` unless prefixed):

- revenue: `RevenueFromContractWithCustomerExcludingAssessedTax`, `Revenues`, `SalesRevenueNet`, `RevenueFromContractWithCustomerIncludingAssessedTax`, `ifrs-full:Revenue`
- costOfRevenue: `CostOfRevenue`, `CostOfGoodsAndServicesSold`, `CostOfGoodsSold`, `ifrs-full:CostOfSales`
- grossProfit: `GrossProfit`, `ifrs-full:GrossProfit`
- operatingIncome: `OperatingIncomeLoss`, `ifrs-full:ProfitLossFromOperatingActivities`
- netIncome: `NetIncomeLoss`, `ProfitLoss`, `ifrs-full:ProfitLoss`
- epsDiluted: `EarningsPerShareDiluted`, `ifrs-full:DilutedEarningsLossPerShare`
- sharesDiluted: `WeightedAverageNumberOfDilutedSharesOutstanding`, `ifrs-full:AdjustedWeightedAverageShares`
- operatingCashFlow: `NetCashProvidedByUsedInOperatingActivities`, `NetCashProvidedByUsedInOperatingActivitiesContinuingOperations`, `ifrs-full:CashFlowsFromUsedInOperatingActivities`
- capex: `PaymentsToAcquirePropertyPlantAndEquipment`, `PaymentsToAcquireProductiveAssets`, `PaymentsToAcquirePropertyPlantAndEquipmentAndIntangibleAssets`, `ifrs-full:PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities`
- rnd: `ResearchAndDevelopmentExpense`, `ifrs-full:ResearchAndDevelopmentExpense`
- sbc: `ShareBasedCompensation`, `AllocatedShareBasedCompensationExpense`
- cash: `CashAndCashEquivalentsAtCarryingValue`, `ifrs-full:CashAndCashEquivalents`
- shortTermInvestments: `MarketableSecuritiesCurrent`, `ShortTermInvestments`, `AvailableForSaleSecuritiesDebtSecuritiesCurrent`
- totalDebt: emitted as the sum, per `end` date, of the first available of {`LongTermDebt`} or {`LongTermDebtNoncurrent` + `LongTermDebtCurrent`}, plus `ShortTermBorrowings` and `CommercialPaper` when present
- inventory: `InventoryNet`, `ifrs-full:Inventories`

Parsing rules: use only units that are a currency code, `<CUR>/shares` (EPS) or `shares`; when a concept has several currency units, use the one with the most facts dated in the last 3 years; emit one `RawFact` per (metric, start, end) choosing, among duplicates, the latest `filed`; for a given (metric, start, end) take the first concept in the list that has a value; ignore the `fy` and `fp` fields entirely; `capex` values are emitted positive; `source: 'sec'`. `createSecSource` fetches the companyfacts URL with the `User-Agent` header and calls `parseCompanyFacts`; `fetchJson` is injectable for tests.

- [ ] **Step 1: Write failing tests** against `fixtures/sec/NVDA.json` and `NBIS.json`:

```ts
const nvda = parseCompanyFacts(NVDA);
const rev = (s: string, e: string) => nvda.find(f => f.metric==='revenue' && f.start===s && f.end===e)?.value;
expect(rev('2026-07-27','2026-10-25')).toBe(115_844_000_000);      // single quarter
expect(rev('2026-01-26','2026-10-25')).toBe(293_681_000_000);      // nine months, kept as reported
expect(rev('2025-01-27','2026-01-25')).toBe(215_938_000_000);      // fiscal year
expect(rev('2021-02-01','2022-01-30')).toBe(26_914_000_000);       // older concept name
expect(new Set(nvda.filter(f=>f.metric==='revenue').map(f=>`${f.start}|${f.end}`)).size)
  .toBe(nvda.filter(f=>f.metric==='revenue').length);              // no duplicates
expect(nvda.filter(f=>f.metric==='capex').every(f=>f.value>=0)).toBe(true);
const nbis = parseCompanyFacts(NBIS);
expect(nbis.find(f=>f.metric==='revenue' && f.end==='2025-12-31')).toMatchObject({ value: 529_800_000, currency: 'USD', form: '20-F' });
expect(nbis.some(f=>f.metric==='revenue' && f.currency==='RUB' && f.end==='2025-12-31')).toBe(false);
```

- [ ] **Step 2:** Run `npx vitest run src/sources/sec`. Expected: FAIL.
- [ ] **Step 3:** Implement. Note for NBIS: several USD revenue values exist for one year (continuing and discontinued operations); choose latest `filed`, and among equal `filed` the largest value.
- [ ] **Step 4:** Run. Expected: PASS. Commit: `feat: SEC companyfacts adapter`.

### Task 5: Periods and single-quarter derivation

**Files:** Create `src/metrics/periods.ts`, `src/metrics/derive.ts`; Test `src/metrics/periods.test.ts`, `src/metrics/derive.test.ts`.

**Interfaces — Produces:**

```ts
export function detectFiscalYearEndMonth(facts: RawFact[]): number;        // from ~365-day revenue facts; default 12
export function makePeriod(start: string, end: string, fyEndMonth: number, quarter: 1|2|3|4|null): Period;
export interface PeriodValue { value: number; source: SourceId; flags: PointFlag[]; }
export interface PeriodTable { periods: Period[]; values: Partial<Record<BaseMetricId, (PeriodValue | null)[]>>; }
export function buildTables(facts: RawFact[], fyEndMonth: number): { quarterly: PeriodTable; annual: PeriodTable };
```

Rules: classify a duration fact by length in days: 80–100 quarter (Q), 170–190 half (H), 260–285 nine months (9M), 350–380 year (FY). A fiscal year is named for the calendar year in which it ends; a year ending on or before the 7th of the month after `fyEndMonth` still belongs to that month (52/53-week calendars). Quarter number = position of the period's end within its fiscal year (end ≈ FY start + n × 91 days). Single-quarter flow value, in priority: reported Q; else H − Q1, 9M − H, FY − 9M (flag `derived`); Q4 EPS = FY EPS − (Q1+Q2+Q3) flagged `derived`; Q4 `sharesDiluted` = FY value flagged `derived`. Point-in-time metrics (`cash`, `shortTermInvestments`, `totalDebt`, `inventory`) take the fact whose `end` equals the period end (±3 days). Tables keep the latest 20 quarters and 5 years, oldest first; a period with no value for a metric holds `null`; a metric with no facts at all is absent from `values`. Labels: `Q3 FY27`, `FY26`; `calendarLabel` uses the months of start+1 day and end, en dash, `Aug–Oct 2026`, spanning years as `Nov 2025–Jan 2026`.

- [ ] **Step 1: Write failing tests** using `parseCompanyFacts` on fixtures:

```ts
expect(detectFiscalYearEndMonth(nvdaFacts)).toBe(1);
expect(detectFiscalYearEndMonth(msftFacts)).toBe(6);
const { quarterly, annual } = buildTables(nvdaFacts, 1);
const last = quarterly.periods.at(-1)!;
expect(last).toMatchObject({ key:'FY2027-Q3', label:'Q3 FY27', fiscalQuarter:3, end:'2026-10-25', calendarLabel:'Aug–Oct 2026' });
expect(quarterly.periods).toHaveLength(20);
expect(quarterly.values.revenue!.at(-1)!.value).toBe(115_844_000_000);
const q4 = quarterly.periods.findIndex(p => p.key==='FY2026-Q4');
expect(quarterly.values.revenue![q4]).toMatchObject({ value: 215_938_000_000 - (/* Q1+Q2+Q3 FY2026 from the fixture */ 0), flags: ['derived'] });
// operating cash flow is reported year-to-date only: every non-Q1 quarter is derived and positive-or-negative but finite
expect(quarterly.values.operatingCashFlow!.every(v => v === null || Number.isFinite(v.value))).toBe(true);
expect(annual.periods.at(-1)!.key).toBe('FY2026');
expect(buildTables(nbisFacts, 12).quarterly.periods).toHaveLength(0);     // annual only
```

Replace the `0` placeholder with the three quarter values read from the fixture when writing the test, so the expected Q4 is a literal number.

- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** Run. Expected: PASS. Commit: `feat: fiscal periods and quarter derivation`.

### Task 6: Derived metrics, split adjustment, valuation, view assembly

**Files:** Create `src/metrics/splits.ts`, `src/metrics/compute.ts`, `src/metrics/valuation.ts`, `src/metrics/view.ts`; Test one `*.test.ts` beside each.

**Interfaces — Produces:**

```ts
export interface Split { date: string; ratio: number; }                                    // ratio 10 = 10-for-1
export function adjustForSplits(table: PeriodTable, splits: Split[]): PeriodTable;          // divides EPS, multiplies shares for periods ending before the split; adds 'splitAdjusted'
export function flagPossibleSplits(table: PeriodTable): PeriodTable;                        // >40% jump in sharesDiluted between adjacent periods -> 'possibleSplit' on both metrics
export function computeSeries(table: PeriodTable, isAnnual: boolean): Record<Exclude<MetricId,'pe'|'ps'|'pfcf'>, Series | null>;
export function computeValuation(quarterly: PeriodTable, price: number | null): { pe: number|null; ps: number|null; pfcf: number|null };
export function buildView(table: PeriodTable, isAnnual: boolean, opts: { price: number | null; currency: string; sourceLabel: string }): ViewData;
```

Formulas: `grossProfit` = reported, else revenue − costOfRevenue; `freeCashFlow` = operatingCashFlow − capex; margins = metric / revenue; `cashAndInvestments` = cash + (shortTermInvestments ?? 0); `revenueGrowthYoY`/`QoQ` and `inventoryGrowthYoY` = v / prev − 1. Change fields: for non-percent units `qoq = v/prev − 1`, `yoy` against 4 periods back (1 back in annual); `null` when either value is `null` or `prev <= 0`; for percent units the change is the difference `v − prev`. Annual view sets every `qoq` to `null`. Valuation uses trailing twelve months = sum of the last 4 quarters: `pe = price / ttmEps` (`null` if ttmEps ≤ 0), `marketCap = price × latest sharesDiluted`, `ps = marketCap / ttmRevenue`, `pfcf = marketCap / ttmFcf` (`null` if ≤ 0); all `null` when price is `null` or fewer than 4 quarters exist. The valuation card's series each hold one non-null point, at the latest period. Card status: `notReported` when every series' base metric is absent from the table; `partial` when any point in the shown range is `null` but not all, with `note` naming the first and last period that have data; `unavailable` for valuation when price is `null` (note `Add a Finnhub API key to see valuation.`) or currency is not `USD` (note `Valuation is hidden for companies that do not report in US dollars.`); else `ok`. Tiles take the latest period's point of their metric.

- [ ] **Step 1: Write failing tests.**

```ts
// splits: NVDA with [{date:'2021-07-20',ratio:4},{date:'2024-06-10',ratio:10}]
const adj = adjustForSplits(q, NVDA_SPLITS);
const shares = adj.values.sharesDiluted!.map(v => v!.value);
for (let i = 1; i < shares.length; i++) expect(Math.abs(shares[i]/shares[i-1] - 1)).toBeLessThan(0.1);   // no cliffs
expect(flagPossibleSplits(q).values.sharesDiluted!.some(v => v?.flags.includes('possibleSplit'))).toBe(true);   // unadjusted is flagged
expect(flagPossibleSplits(adj).values.sharesDiluted!.some(v => v?.flags.includes('possibleSplit'))).toBe(false);
// compute, on a hand-built 6-quarter table: revenue [100,110,121,133,150,165], costOfRevenue [40,44,48,53,60,66]
expect(s.grossMargin!.points[5].value).toBeCloseTo(0.6);
expect(s.revenue!.points[5]).toMatchObject({ qoq: expect.closeTo(0.10), yoy: expect.closeTo(0.5) });
expect(s.revenue!.points[3].yoy).toBeNull();                       // fewer than 5 periods back
expect(s.grossMargin!.changeUnit).toBe('pp');
expect(s.inventory).toBeNull();                                    // metric absent
// null never becomes zero
expect(computeSeries(tableWithNullRevenueAt2,false).revenueGrowthQoQ!.points[3].value).toBeNull();
// valuation
expect(computeValuation(lossMakingTable, 100).pe).toBeNull();
expect(computeValuation(threeQuarterTable, 100)).toEqual({ pe:null, ps:null, pfcf:null });
// view
const v = buildView(snowLikeTable, false, { price:null, currency:'USD', sourceLabel:'SEC filings' });
expect(v.cards.map(c=>c.id)).toEqual([...CARD_IDS]);
expect(v.cards.find(c=>c.id==='inventory')!.status).toBe('notReported');
expect(v.cards.find(c=>c.id==='valuation')!.status).toBe('unavailable');
```

- [ ] **Step 2:** Run. Expected: FAIL. **Step 3:** Implement. **Step 4:** `npm run check`. Expected: PASS. Commit: `feat: derived metrics, splits, valuation, view assembly`. Open the pull request and merge.

---

# Workstream B: Providers and storage

### Task 7: Storage

**Files:** Create `src/store/db.ts`, `src/store/cache.ts`, `src/store/tickers.ts`, `src/store/watchlist.ts`; Test beside each.

**Interfaces — Produces:**

```ts
export function openDb(path?: string): Database;                 // default 'data/app.db'; ':memory:' in tests; creates tables if missing
export function getCached<T>(db: Database, source: string, key: string, maxAgeMs: number): { body: T; fetchedAt: string } | null;
export function getCachedAnyAge<T>(db: Database, source: string, key: string): { body: T; fetchedAt: string } | null;
export function putCached(db: Database, source: string, key: string, body: unknown, now?: Date): void;
export function countCallsToday(db: Database, source: string, now?: Date): number;   // puts since 00:00 UTC
export function replaceTickers(db: Database, rows: { ticker: string; cik: string; name: string }[]): void;
export function findTicker(db: Database, ticker: string): { ticker: string; cik: string; name: string } | null;
export function searchTickers(db: Database, q: string, limit?: number): SearchResult[];   // default 8
export function parseSecTickers(json: unknown): { ticker: string; cik: string; name: string }[];   // www.sec.gov/files/company_tickers.json
export function listTickers(db: Database): string[];             // watchlist, oldest first
export function addTicker(db: Database, ticker: string): void;   // idempotent
export function removeTicker(db: Database, ticker: string): void;
```

Search order: exact ticker, then ticker prefix, then name contains; case-insensitive; `cik` zero-padded to 10 digits.

- [ ] **Step 1: Write failing tests:** cache round-trip and expiry with an injected `now` (a 25-hour-old entry is `null` at `maxAgeMs` 24 h but returned by `getCachedAnyAge`); `countCallsToday` counts 2 after two puts; `parseSecTickers({ '0': { cik_str: 1045810, ticker: 'NVDA', title: 'NVIDIA CORP' } })` → `[{ ticker:'NVDA', cik:'0001045810', name:'NVIDIA CORP' }]`; `searchTickers(db,'nv')[0].ticker === 'NVDA'` with NVDA and ENVX loaded, and `searchTickers(db,'nvidia')` finds NVDA; watchlist add twice lists once.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS). Commit: `feat: sqlite cache, ticker search, watchlist`.

### Task 8: Alpha Vantage and Finnhub adapters

**Files:** Create `src/sources/alphavantage/parse.ts`, `src/sources/alphavantage/index.ts`, `src/sources/finnhub/index.ts`, `fixtures/alphavantage/{INCOME_STATEMENT,BALANCE_SHEET,CASH_FLOW}.sample.json`, `fixtures/finnhub/quote.sample.json`; Test beside each.

**Interfaces — Produces:**

```ts
export function parseAlphaVantage(income: unknown, balance: unknown, cashFlow: unknown): RawFact[];   // quarterlyReports only
export class QuotaExceededError extends Error {}
export function createAlphaVantageSource(apiKey: string | undefined, fetchJson?: (url: string) => Promise<unknown>): StatementSource;
export function createFinnhubPriceSource(apiKey: string | undefined, fetchJson?: (url: string) => Promise<unknown>): PriceSource;
```

Endpoints: `https://www.alphavantage.co/query?function=INCOME_STATEMENT|BALANCE_SHEET|CASH_FLOW&symbol=<T>&apikey=<K>`; `https://finnhub.io/api/v1/quote?symbol=<T>&token=<K>` (field `c` = price, `t` = unix seconds). Field mapping from `quarterlyReports[]` (`fiscalDateEnding` = `end`; `start` = the day after the previous report's `fiscalDateEnding`, or `end` minus 3 months plus 1 day for the oldest; `reportedCurrency` = `currency`; strings `'None'` are skipped): revenue `totalRevenue`; costOfRevenue `costOfRevenue`; grossProfit `grossProfit`; operatingIncome `operatingIncome`; netIncome `netIncome`; rnd `researchAndDevelopment`; operatingCashFlow `operatingCashflow`; capex `capitalExpenditures` (absolute value); sbc `stockBasedCompensation` (from CASH_FLOW; skip when absent); cash `cashAndCashEquivalentsAtCarryingValue`; shortTermInvestments `shortTermInvestments`; totalDebt `shortLongTermDebtTotal`; inventory `inventory`; sharesDiluted `commonStockSharesOutstanding`. `epsDiluted` is not emitted (Alpha Vantage statements lack it; the metrics layer leaves it `null`). `form: 'AV'`, `source: 'alphavantage'`, `filed` = `end`. A response containing a `Note` or `Information` key throws `QuotaExceededError`. With no key, `fetchFacts` returns `[]` and `fetchQuote` returns `null` without any request. Because no key exists yet, the sample files are hand-written in the documented response shape with three quarters each; mark them clearly as shape samples in a top-level `"_comment"`.

- [ ] **Step 1: Write failing tests:** parse the three samples and assert one revenue fact per quarter with the exact sample values and computed `start`; a `'None'` field yields no fact; a `{ Information: '…rate limit…' }` payload rejects with `QuotaExceededError`; no-key source never calls `fetchJson` (spy); Finnhub `{ c: 187.5, t: 1798000000 }` → `{ value: 187.5, currency: 'USD', asOf: <ISO of t>, source: 'finnhub' }`; `{ c: 0 }` → `null`.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS). Commit: `feat: Alpha Vantage and Finnhub adapters`.

### Task 9: Overrides, manual quarters and the Nebius file

**Files:** Create `data/overrides.json`, `data/manual-quarters/NBIS.json`, `src/store/overrides.ts`, `src/sources/manual/index.ts`; Test beside each module.

**Interfaces — Produces:**

```ts
export interface CompanyOverride { companyType?: CompanyType; historyStart?: string; historyNote?: string; splits?: Split[]; }
export function getOverride(ticker: string): CompanyOverride;                 // {} when none
export function createManualSource(dir?: string): StatementSource;            // default 'data/manual-quarters'; [] when no file
export function applyHistoryStart(facts: RawFact[], historyStart?: string): RawFact[];   // drops facts ending before the date
```

`data/overrides.json`: NVDA `{ splits: [{date:'2021-07-20',ratio:4},{date:'2024-06-10',ratio:10}] }`; MSFT, AMZN, GOOGL, META, ORCL `{ companyType:'hyperscaler' }`; NBIS `{ companyType:'hyperscaler', historyStart:'2024-01-01', historyNote:'Figures before the mid-2024 separation from Yandex describe a different business and are hidden.' }`. `Split` is re-declared here structurally (`{date, ratio}`) so B does not import from A.

`data/manual-quarters/NBIS.json` shape: `{ ticker, currency:'USD', source:'6-K results releases', quarters:[{ end:'2024-09-30', filed:'YYYY-MM-DD', url:'<SEC exhibit URL>', values:{ revenue, costOfRevenue, operatingIncome, netIncome, epsDiluted, sharesDiluted, operatingCashFlow, capex, rnd, sbc, cash, totalDebt } }] }`. Values are in dollars (not millions); a figure the release does not give is omitted, never guessed. The manual source emits each as a single-quarter `RawFact` (`start` = first day of the quarter, `form:'6-K'`, `source:'manual'`). Fill it for 2024 Q3 through 2026 Q3 from the Nebius results releases: list the company's 6-K filings from `https://data.sec.gov/submissions/CIK0001513845.json`, open each quarterly results exhibit (`ex99-1`) on `www.sec.gov`, and take figures for continuing operations. Record the `url` of every release used. If a release cannot be fetched, leave that quarter out and list it in the pull request.

- [ ] **Step 1: Write failing tests:** `getOverride('NVDA').splits` has 2 entries; `getOverride('ZZZZ')` is `{}`; `applyHistoryStart` drops a fact ending `2023-12-31` and keeps `2024-03-31` for `historyStart` `2024-01-01`; `createManualSource().fetchFacts({ticker:'NBIS',cik:'0001513845'})` returns revenue facts whose `end` values are strictly increasing quarter ends starting `2024-09-30`, every fact has `source:'manual'`, and the 2025 quarters' revenue sums to within 2% of `529_800_000` (the annual figure the SEC reports); every `quarters[].url` starts with `https://www.sec.gov/`.
- [ ] **Step 2–4:** Run (FAIL), implement and fill the file, run (PASS). `npm run check`. Commit: `feat: overrides and Nebius quarterly file`. Open the pull request and merge.

---

# Workstream C: Interface shell

### Task 10: Layout, home, stock page, glossary page

**Files:** Modify `app/layout.tsx`, `app/page.tsx`; Create `app/stock/[ticker]/page.tsx`, `app/stock/[ticker]/StockView.tsx`, `app/stock/[ticker]/not-found.tsx`, `app/glossary/page.tsx`, `src/ui/shell/SearchBox.tsx`, `src/ui/shell/WatchlistPanel.tsx`, `src/ui/shell/WatchlistButton.tsx`, `src/ui/shell/ViewControls.tsx`, `src/ui/shell/Notices.tsx`, `src/ui/shell/CompanyHeader.tsx`; Test beside each component.

**Interfaces — Consumes:** `getCompanyPage`, `CompanyNotFoundError`, the three HTTP routes, `Tiles`, `CardGrid` (placeholders until D merges), `formatValue`, `formatChange`. For the glossary page: `import glossary from '@/content/glossary.json'` typed as `{ id: string; term: string; short: string; long: string }[]`; S0 created it as `[]` and E fills it, so render an empty state `The glossary is being written.` when it is empty. Do not edit the file. **Produces:** routes `/`, `/stock/[ticker]`, `/glossary`.

Behaviour:
- **Top bar** (in `layout.tsx`, every page): app name "Fundamentals" linking to `/`, `SearchBox`, link "Glossary".
- **SearchBox:** text input, placeholder `Search ticker or company`; after 2+ characters and a 200 ms debounce, calls `/api/search?q=`; shows up to 8 results as `TICKER — Name`; Enter or click navigates to `/stock/<TICKER>`; arrow keys move the selection; Escape closes; no results shows `No company found`.
- **Home `/`:** heading `Fundamentals`, one line of intro, `WatchlistPanel` (rows: ticker, name, price, revenue growth YoY coloured `--pos`/`--neg`, remove button; empty state `Your watchlist is empty. Search for a company to add it.`).
- **Stock page:** server component calls `getCompanyPage(params.ticker)`; on `CompanyNotFoundError` calls `notFound()`; `not-found.tsx` says `We could not find "<ticker>". Check the symbol and try again.` with the search box. Renders `CompanyHeader` (ticker, name, price or `—`, latest period `label` + `calendarLabel`, `WatchlistButton` toggling `Add to watchlist` / `In watchlist`), `Notices` (one banner per `Notice`, `warn` in `--warn`), then client component `StockView` holding state `view` (default `'quarterly'`) and `range` (default `20`), which renders `Tiles` with the active view's tiles, `ViewControls`, and `CardGrid`.
- **ViewControls:** two segmented controls, `Quarterly | Annual` and `5Y | 3Y | 1Y`, with `aria-pressed`.
- **Layout:** max width 1280 px, 16 px page padding on phones; tiles in a 6-column grid on desktop, 3 at ≥640 px, 2 below; everything usable at 375 px wide with no horizontal scroll.

- [ ] **Step 1: Write failing tests** (mock `fetch`): typing `nv` shows `NVDA — NVIDIA Corp` and Enter calls the router with `/stock/NVDA`; typing one character makes no request; `ViewControls` click on `Annual` calls `onViewChange('annual')`; `StockView` with the NVDA sample renders `Tiles` and `CardGrid` with `view='quarterly'`, `range=20`, and after clicking `3Y` with `range=12`; `Notices` renders the NBIS notice text; `WatchlistPanel` with `[]` shows the empty state; `WatchlistButton` posts `{ticker:'NVDA'}` to `/api/watchlist`.
- [ ] **Step 2–4:** Run (FAIL), implement, run `npm run check` (PASS). Then `npm run dev`, open `/stock/NVDA`, `/stock/NBIS`, `/stock/zzzz` and `/` at desktop width and at 375 px; fix anything that overflows.
- [ ] **Step 5:** Commit: `feat: interface shell`. Open the pull request and merge.

---

# Workstream D: Tiles and chart cards

### Task 11: Headline tiles

**Files:** Modify `src/ui/stock/Tiles.tsx`; Create `src/ui/stock/ChangeBadge.tsx`; Test beside each.

**Interfaces — Consumes:** `Tile`, `Period`, `METRIC_LABELS`, `formatValue`, `formatChange`. **Produces:** `Tiles` (signature fixed in Task 3) and `export function ChangeBadge(props: { label: 'QoQ' | 'YoY'; change: number | null; changeUnit: 'pct' | 'pp' }): JSX.Element`.

Each tile: metric label, large value, two `ChangeBadge`s (`QoQ`, `YoY`), and the period label in muted text. A positive change uses `--pos` with `▲`, negative `--neg` with `▼`, `null` shows `—` in `--muted`. A `null` QoQ badge is omitted entirely in annual view (all tiles have `qoq: null`).

- [ ] **Step 1: Write failing tests:** with the NVDA sample quarterly tiles, 6 tiles render in `TILE_IDS` order; the revenue tile shows `$115.8B`; a tile with `yoy: null` shows `—`; a negative change renders with `data-direction="down"`; with annual tiles no element has text `QoQ`.
- [ ] **Step 2–4:** Run (FAIL), implement, run (PASS). Commit: `feat: headline tiles`.

### Task 12: Chart cards

**Files:** Modify `src/ui/stock/CardGrid.tsx`; Create `src/ui/stock/ChartCard.tsx`, `src/ui/stock/MetricChart.tsx`, `src/ui/stock/ChartTooltip.tsx`, `src/ui/stock/NotReportedList.tsx`, `src/ui/stock/chartData.ts`; Test beside each.

**Interfaces — Consumes:** `CardData`, `CARD_DEFS`, `CompanyPageData`, `getExplanation`, `ExplanationBlock`. **Produces:** `CardGrid` (signature fixed in Task 3) and

```ts
// chartData.ts — pure, carries the logic so charts stay thin
export interface ChartRow { period: string; label: string; calendarLabel: string; [metric: string]: number | string | null; }
export function toChartRows(card: CardData, periods: Period[], count: number): ChartRow[];   // last `count` periods
export function visibleCount(view: 'quarterly' | 'annual', range: 20 | 12 | 4): number;      // quarterly 20/12/4; annual 5/3/2
```

Behaviour:
- `CardGrid` renders, in `CARD_IDS` order, one `ChartCard` for every card whose status is `ok`, `partial` or `unavailable`; `notReported` cards are left out and named in `NotReportedList` at the bottom under the heading `Not reported by this company`. Two columns at ≥1024 px, one below.
- `ChartCard`: title from `CARD_DEFS`; chart area 240 px high; under it the `sourceLabel` in muted text as `Source: …`; then `<ExplanationBlock explanation={getExplanation(card, periods, company, view)} />`. `partial` shows the card's `note` above the chart in `--warn`. `unavailable` shows the `note` in place of the chart and still shows the explanation.
- `MetricChart` (Recharts `ComposedChart` in a `ResponsiveContainer`): series drawn per `CARD_DEFS` (`bar` → `Bar`, `line` → `Line` with dots); colours in order `--accent`, `--accent-2`, `--accent-3`; a right Y axis only when a series has `axis: 'right'`; axis ticks formatted with `formatValue`; X axis shows `Period.label`, thinning to every second label when more than 12 periods; negative bars extend below a visible zero line; `null` values leave a gap (`connectNulls={false}`), never a zero; a legend when the card has more than one series; a point flagged `possibleSplit` gets a `--warn` marker.
- `ChartTooltip` (hover and tap): period `label` and `calendarLabel`, then per series the label, value, and QoQ and YoY via `formatChange`; flags shown as text: `derived` → `Calculated from year-to-date figures`, `splitAdjusted` → `Adjusted for stock split`, `possibleSplit` → `Possible unadjusted stock split`.
- The valuation card is the exception: it has one period, so it renders three stat blocks (`P/E`, `P/S`, `P/FCF`, each via `formatValue(…,'ratio')`, `—` when `null`) with the line `Trailing twelve months at $<price>` instead of a chart.

- [ ] **Step 1: Write failing tests.** `chartData.test.ts`: `visibleCount('annual', 4) === 2`; `toChartRows(nvdaRevenueCard, periods, 12)` has 12 rows, the last with `revenue: 115_844_000_000` and `label: 'Q3 FY27'`; a `null` value stays `null` in the row. Component tests (mock `ResizeObserver`; assert on structure, not SVG geometry): `CardGrid` with SNOW renders 11 cards and lists `Inventory` under `Not reported by this company`; with TSM the valuation card shows `Valuation is hidden for companies that do not report in US dollars.` and no chart; with NBIS (9 periods, `range` 20) the revenue chart receives 9 rows; `ChartTooltip` given a point with `yoy: null` and flag `derived` shows `—` and `Calculated from year-to-date figures`; with NVDA the valuation card shows three stat blocks.
- [ ] **Step 2–4:** Run (FAIL), implement, `npm run check` (PASS). Then `npm run dev` and look at `/stock/NVDA`, `/stock/SNOW` (negative bars), `/stock/NBIS`, `/stock/TSM` at desktop width and 375 px.
- [ ] **Step 5:** Commit: `feat: chart cards`. Open the pull request and merge.

---

# Workstream E: Explanations

### Task 13: Sentence engine

**Files:** Modify `src/explain/index.ts`; Create `src/explain/sentences.ts`, `src/explain/content.ts`; Test `src/explain/sentences.test.ts`, `src/explain/index.test.ts`.

**Interfaces — Consumes:** `CardData`, `Period`, `CARD_DEFS`, `METRIC_LABELS`, `formatValue`, content files from Task 14. **Produces:** `getExplanation` (signature fixed in Task 3) and

```ts
export function describeSeries(series: Series, periods: Period[], view: 'quarterly' | 'annual', currency: string): string | null;
export interface CardContent { what: string; primaryMetric: MetricId;
  learnMore: { definition: string; calculation: string; whyItMatters: string; watchFor: string };
  typeNotes?: Partial<Record<CompanyType, string>>; }
export function loadCardContent(id: CardId): CardContent;
```

`describeSeries` builds the "this period" text from the latest non-null point, in this fixed form (quarterly shown; annual drops the QoQ clause and says `the previous year`):

- Currency/share metrics: `<Label> was <value> in <period label>, <up|down> <X%> from a year ago and <up|down> <Y%> from last quarter.`
- Percent metrics: `<Label> was <value> in <period label>, <up|down> <X.X> points from a year ago and <up|down> <Y.Y> points from last quarter.`
- A change with absolute value under 0.5% (or 0.1 points) reads `flat`; a `null` YoY drops its clause; if both are `null` the sentence ends after the period label.
- A second sentence when at least 8 periods of YoY exist for a non-percent metric: `It has grown year over year in <n> of the last 8 quarters.`
- For the `revenue` and `revenueGrowth` cards a third sentence compares the latest YoY growth with the previous period's: more than 1 point higher → `Growth is speeding up.`; more than 1 point lower → `Growth is slowing down.`; else `Growth is steady.`
- A negative latest value for netIncome or freeCashFlow replaces the first sentence's subject with `<Label> was negative at <value> in <period label>`, followed by the same change clauses computed on the values as reported.
- Returns `null` when the series has no non-null point.

`getExplanation`: `what` from content; `thisPeriod` = `describeSeries` of the series matching `primaryMetric` (`null` for `notReported`/`unavailable`); `learnMore` = four entries with headings `What it is`, `How it is calculated`, `Why it matters`, `What to watch for`; `typeNote` = `typeNotes[company.companyType] ?? null`. No sentence may contain the words buy, sell, cheap, expensive, undervalued, overvalued, should.

- [ ] **Step 1: Write failing tests** with hand-built series:

```ts
// revenue 8 quarters ending 115_844_000_000, yoy 1.032, qoq 0.204, previous yoy 0.71, all 8 yoy positive
expect(describeSeries(rev, periods, 'quarterly', 'USD')).toBe(
  'Revenue was $115.8B in Q3 FY27, up 103.2% from a year ago and up 20.4% from last quarter. It has grown year over year in 8 of the last 8 quarters.');
// gross margin 0.734, yoy -0.012, qoq 0.0004
expect(describeSeries(gm, periods, 'quarterly', 'USD')).toBe(
  'Gross margin was 73.4% in Q3 FY27, down 1.2 points from a year ago and flat from last quarter.');
expect(describeSeries(revNoYoy, periods9, 'quarterly', 'USD')).toBe('Revenue was $980.8M in Q3 FY26, up 12.0% from last quarter.');
expect(describeSeries(allNull, periods, 'quarterly', 'USD')).toBeNull();
expect(describeSeries(negFcf, periods, 'quarterly', 'USD')).toMatch(/^Free cash flow was negative at -\$1\.2B in /);
expect(getExplanation(revenueCard, periods, nvda, 'quarterly').thisPeriod).toMatch(/Growth is speeding up\.$/);
expect(getExplanation(inventoryNotReported, periods, snow, 'quarterly').thisPeriod).toBeNull();
expect(getExplanation(capexCard, periods, msft, 'quarterly').typeNote).toBeTruthy();
```

Plus one test that runs `getExplanation` over every card of all six sample pages in both views and asserts no banned word appears and `what` is non-empty.

- [ ] **Step 2–4:** Run (FAIL), implement (Task 14's content must exist for the last tests; do Task 14 Step 3 first if needed), run (PASS). Commit: `feat: explanation sentence engine`.

### Task 14: Content, glossary, explanation components

**Files:** Create `content/cards/<cardId>.json` for all 12 `CARD_IDS`, `content/glossary.json`; Modify `src/ui/explain/ExplanationBlock.tsx`, `src/ui/explain/Term.tsx`; Create `src/ui/explain/withTerms.tsx`; Test `content/content.test.ts`, `src/ui/explain/ExplanationBlock.test.tsx`.

**Interfaces — Produces:** content files in the `CardContent` shape; `content/glossary.json` as `{ id, term, short, long }[]`; `export function withTerms(text: string): React.ReactNode` (wraps the first occurrence of each glossary term in a `Term`).

Content rules: `what` is one sentence, at most 140 characters, no jargon without a glossary entry. Each `learnMore` field is 1–3 sentences. `primaryMetric`: revenue→revenue, revenueGrowth→revenueGrowthYoY, margins→grossMargin, earnings→netIncome, freeCashFlow→freeCashFlow, capex→capex, rnd→rndPctRevenue, sbc→sbcPctRevenue, cashDebt→cashAndInvestments, shares→sharesDiluted, inventory→inventory, valuation→pe. `typeNotes` are required for: capex (hyperscaler, semiconductor), freeCashFlow (hyperscaler), sbc (software), inventory (semiconductor), rnd (semiconductor, software), margins (software, semiconductor). Example, fixed copy for `freeCashFlow.what`: `Cash the business generated after paying for its equipment and data centers.` Glossary must define at least: YoY, QoQ, TTM, Revenue, Gross margin, Operating margin, Net margin, Net income, EPS, Diluted, Free cash flow, Operating cash flow, Capex, R&D, Stock-based compensation, Dilution, Inventory, Debt, P/E, P/S, P/FCF, Fiscal year, Percentage point, GAAP, Stock split. `short` is at most 120 characters (the tooltip); `long` is 2–4 sentences (the glossary page).

Components: `ExplanationBlock` shows `What it shows` + `what`; `This quarter`/`This year` + `thisPeriod` when not `null`; a `Learn more` button (`aria-expanded`) that reveals the four `learnMore` entries and, when present, the `typeNote` under the heading `For this kind of company`. All text passes through `withTerms`. `Term` renders a dotted-underline `<button>` that shows `short` in a popover on hover, focus and tap, with a link `Glossary` to `/glossary#<id>`.

- [ ] **Step 1: Write failing tests.** `content.test.ts`: every `CARD_IDS` entry has a file that satisfies a zod schema of `CardContent`; `what.length <= 140`; the required `typeNotes` exist; glossary ids are unique and include `yoy`, `qoq`, `ttm`; every `short.length <= 120`; no banned word anywhere in `content/`. `ExplanationBlock.test.tsx`: learn-more content is hidden until the button is clicked; `thisPeriod: null` renders no `This quarter` heading; text containing `YoY` renders a `Term` button whose popover shows the glossary `short`.
- [ ] **Step 2–4:** Run (FAIL), write the content and components, `npm run check` (PASS).
- [ ] **Step 5:** Commit: `feat: explanation content, glossary, components`. Open the pull request and merge.

---

# Stage S2: Integration (one worker, after A–E are merged)

### Task 15: Live page assembly

**Files:** Modify `src/server/company.ts`, `src/server/search.ts`, `src/server/watchlist.ts`; Create `src/server/assemble.ts`, `src/server/companyType.ts`, `scripts/make-real-pages.ts`; Test `src/server/assemble.test.ts`, `src/server/company.test.ts` (extend).

**Interfaces — Produces:**

```ts
export function companyTypeFromSic(sic: string | undefined): CompanyType;    // 3674 -> semiconductor; 7370–7374 -> software; else other
export interface AssembleInput { ticker: string; name: string; cik: string; sic?: string;
  secFacts: RawFact[]; foreignQuarterFacts: RawFact[]; foreignSource: SourceId | null;
  quote: PriceQuote | null; override: CompanyOverride; now: Date; staleNotice?: string; }
export function assemblePage(input: AssembleInput): CompanyPageData;         // pure
```

`assemblePage`: apply `historyStart`; currency = currency of the latest revenue fact; `isForeignFiler` = no SEC fact has form `10-Q` or `10-K`; quarterly table from SEC facts for domestic filers, from `foreignQuarterFacts` for foreign filers; annual table always from SEC facts; apply override splits, then `flagPossibleSplits`; `companyType` = override, else SIC; `sourceLabel`: `SEC filings (10-Q, 10-K)`, `Alpha Vantage`, or `Company results releases (6-K)`; notices: the override `historyNote`; `Quarterly data is not available for this company because it reports to the SEC only once a year.` when a foreign filer has no quarters; `Some share figures may not be adjusted for a stock split.` when any `possibleSplit` flag remains; `staleNotice` when given. The result must pass `companyPageDataSchema`.

`getCompanyPage` (live): `findTicker` (load tickers from `www.sec.gov/files/company_tickers.json` when the table is empty or older than 7 days) → unknown ticker throws `CompanyNotFoundError`; SEC companyfacts and `submissions` (for `sic`) through the 24-hour cache; for a foreign filer, quarter facts from the manual source if a file exists, else Alpha Vantage through the 7-day cache, never calling when `countCallsToday(db,'alphavantage') >= 22`, and on `QuotaExceededError` or no key falling back to `getCachedAnyAge` with `staleNotice` `Quarterly figures were last updated on <date>.`; quote from Finnhub through a 15-minute cache; any upstream failure with a cached copy serves the cached copy with a stale notice; with no cached copy and SEC unreachable, throw an error the route turns into 503 `{error:'upstream_unavailable'}`. Setting `DATA_MODE=fixtures` keeps the S0 behaviour (used by tests and offline demos). `searchCompanies` uses `searchTickers`; the watchlist uses the store and, per item, the stored page only (never triggers a fetch): `price` and `revenueGrowthYoY` are `null` for a company never opened.

- [ ] **Step 1: Write failing tests.** `assemble.test.ts` using `parseCompanyFacts` on fixtures and the real `data/` files: NVDA → 20 quarters, latest revenue `115_844_000_000`, no `possibleSplit` notice, `companyType 'semiconductor'`; NBIS (SEC facts + manual facts) → `isForeignFiler`, first quarterly period `FY2024-Q3`, annual periods exactly `FY2024`, `FY2025`, the Yandex notice present, no period ending before 2024; TSM (SEC facts only, no quarter facts) → quarterly `periods` empty with the "not available" notice, valuation `unavailable`; SNOW → inventory `notReported`; all four results pass `companyPageDataSchema`. `company.test.ts` with injected fetchers: unknown ticker rejects `CompanyNotFoundError`; a second call within 24 h makes no SEC request; Alpha Vantage is not called when 22 calls are already counted today; SEC failure with a cached copy resolves with a stale notice.
- [ ] **Step 2–4:** Run (FAIL), implement, `npm run check` (PASS).
- [ ] **Step 5:** `scripts/make-real-pages.ts` regenerates `fixtures/pages/*.json` from the real pipeline on recorded facts (`source` values real, no network); run it, re-run `npm run check`, fix any interface test that relied on sample-only values. Commit: `feat: live page assembly`.

### Task 16: End-to-end check and hand-over

**Files:** Create `scripts/live-check.ts`, `docs/STATUS.md`; Modify `README.md`.

- [ ] **Step 1:** `scripts/live-check.ts` (`npm run live-check`): for each sample ticker call the live `getCompanyPage`, validate against the schema, and print one line per company: periods found, latest period, latest revenue, cards by status, notices. For NBIS, when `ALPHAVANTAGE_API_KEY` is set, also fetch Alpha Vantage quarters and print each quarter's revenue beside the manual file's, marking differences over 2%. Print `skipped: no key` for any check that needs an absent key. Exit non-zero only on a schema failure.
- [ ] **Step 2:** Run `npm run live-check` and `npm run build`. Expected: both succeed. Fix what fails.
- [ ] **Step 3:** Run `npm run start`, open `/`, `/stock/NVDA`, `/stock/MSFT`, `/stock/AMD`, `/stock/SNOW`, `/stock/NBIS`, `/stock/TSM`, `/stock/AAPL` (a company outside the samples), `/stock/JPM` (a bank), `/stock/zzzz`, `/glossary`, at desktop width and at 375 px. Each must load without an error overlay; record for each what is shown and anything wrong.
- [ ] **Step 4:** Write `docs/STATUS.md`: what works, the live-check output, every known problem found in Step 3 that was not fixed, what the owner must do (create `.env.local`, add the two free keys, `npm install`, `npm run dev`), and what is deferred (analyst estimates, valuation over time, AI commentary, comparison, segments). Update the README run instructions to match.
- [ ] **Step 5:** `npm run check`. Commit: `feat: live check and status report`. Open the pull request and merge.
