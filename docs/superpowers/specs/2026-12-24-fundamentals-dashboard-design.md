# Fundamentals dashboard design

Dec 24, 2026 · @Amit Izhari

A personal, local web dashboard that shows the fundamentals of any US-listed stock as quarterly charts and explains in plain English what each chart means.

## Intent

The dashboard is a learning tool as much as a data tool: it teaches its owner to read a company while he researches it.

The owner has invested for about two years and moved in the last six months from chart-based trading to picking companies by their financial reports. He picks companies on fundamentals and times entries with fundamentals plus price charts. Price charts stay in TradingView. Financial reports are where he gets lost: many numbers, no clear sense of which matter most, and terms such as YoY that are not yet second nature.

He invests only in US-listed growth companies: AI, hyperscalers, semiconductors, cloud, and software more broadly. The company he follows most closely is Nebius (NBIS).

Success is: search a ticker, see the handful of numbers that matter first, see every metric quarter by quarter with its change against the previous quarter and the same quarter last year, and understand from the text beside each chart what it shows and why it matters.

## Goals, non-goals and anti-goals

**Goals for version 1**

- Search any US-listed company by ticker or name and open its stock page.
- Headline numbers at the top, then 12 chart cards, quarterly by default with an annual toggle, 5 years of history.
- Every number shown with its QoQ and YoY change.
- An explanation beside every chart, in English, in three layers (see Explanations).
- A simple watchlist.
- Runs locally on the owner’s computer, comfortable on desktop and usable on a phone over home Wi-Fi.
- Free data only, with the data source swappable for a paid one without touching the interface.
- Every chart states which source its numbers came from.

**Non-goals for version 1** (planned later, so the design must not block them)

- AI commentary beside charts and an AI summary of the stock.
- Comparing companies side by side, and screening.
- Analyst estimates. They are a nice-to-have and come in a later stage if the free quota allows.
- Revenue by segment and adjusted (non-GAAP) figures. Free sources do not provide them reliably.
- Access from outside the home network, user accounts, cloud hosting.
- Price charts and technical analysis.

**Anti-goals** (the product fails if these happen, even if it works)

- A wall of numbers with no hierarchy. That is the problem the owner already has.
- A number shown without its source, or a wrong number shown silently. Missing data must look missing.
- Explanations written as buy or sell advice.
- A monthly bill, or a setup that takes more than one command to run.

## The stock page

The page reads top-down: the few numbers that matter, then one card per metric. The look is dark and clean (design direction C): headline tiles on top, chart cards below.

**Changed after the reviews:** the cards are grouped (growth, profitability, cash and investment, balance sheet and shares, price against results) and stacked one under another at full width, on an open page without boxes or rules: space and type size separate the parts. Each chart opens with a sentence on its latest figure, with a rise in green and a fall in red. Bars are rounded and the latest one is brightest, lines are smooth. A measure on a second scale, such as capex as a percentage of revenue, had its own strip under the bars; since December 25, 2026 it is a line over the bars, with its own scale on the right and the same grid lines. “Learn more” leads to a page for that chart, `/stock/<ticker>/<chart>`, with a larger chart, key figures for context, the full explanation, each measure on its own, a table of every figure, the terms used, and links to the neighbouring charts and back. The view and range travel in the address. The sketch below shows the first version.

```text
+--------------------------------------------------------------+
| [ Search ticker or company ]              Watchlist (5)      |
+--------------------------------------------------------------+
| NVDA  NVIDIA Corp   $xxx.xx     [+ Watchlist]                |
| Fiscal Q3 2027 (Aug-Oct 2026) · Source: SEC 10-Q             |
+----------+----------+----------+----------+---------+--------+
| Revenue  | Rev grow | Gross    | Operating| Free    | EPS    |
| $115.8B  | +103%YoY | margin   | margin   | cash    | $x.xx  |
| QoQ +20% | was +xx% | xx.x%    | xx.x%    | flow    | QoQ..  |
| YoY+103% |          | QoQ/YoY  | QoQ/YoY  | $xx.xB  | YoY..  |
+----------+----------+----------+----------+---------+--------+
| [Quarterly | Annual]                         [5Y | 3Y | 1Y]  |
+------------------------------+-------------------------------+
| Revenue                      | Revenue growth                |
| (bar chart, 20 quarters)     | (YoY and QoQ lines)           |
| What it shows: one line      | What it shows: one line       |
| This quarter: one sentence   | This quarter: one sentence    |
| [Learn more v]               | [Learn more v]                |
+------------------------------+-------------------------------+
| ... more cards ...                                           |
```

**Headline tiles (6):** revenue, revenue growth YoY, gross margin, operating margin, free cash flow, diluted EPS. Each shows the latest quarter with its QoQ and YoY change, coloured green or red.

**Chart cards (12), in this order:**

| # | Card | What is plotted |
| --- | --- | --- |
| 1 | Revenue | Revenue per quarter |
| 2 | Revenue growth | YoY % and QoQ % per quarter |
| 3 | Margins | Gross, operating and net margin % |
| 4 | Net income and EPS | Net income bars, diluted EPS line |
| 5 | Free cash flow | Operating cash flow minus capex, with FCF margin % |
| 6 | Capex | Capital expenditure, and as % of revenue |
| 7 | R&D | R&D expense as % of revenue |
| 8 | Stock-based compensation | SBC, and as % of revenue |
| 9 | Cash vs debt | Cash and short-term investments against total debt |
| 10 | Shares outstanding | Diluted weighted-average shares |
| 11 | Inventory | Inventory, with inventory growth against revenue growth |
| 12 | Valuation | P/E, P/S and P/FCF on trailing twelve months at the current price |

Rules that apply to every card:

- Hovering or tapping a bar shows the value, its QoQ and YoY change, and the period as fiscal label plus calendar months.
- A card whose metric does not apply to the company (inventory for a software company) is hidden and listed under “Not reported by this company” at the bottom.
- A card with partial data shows what exists and says what is missing. It never fills gaps with zeros.
- Quarterly is the default. The annual toggle and the range selector apply to the whole page.

**Other screens:** a home screen with the search box and the watchlist (ticker, name, price, latest revenue growth), and nothing else in version 1.

## Explanations

Every chart card carries three layers of explanation, all in English and none of them using AI in version 1.

| Layer | When it shows | Content | Example for free cash flow |
| --- | --- | --- | --- |
| What it shows | Always | One sentence defining the chart | “Cash the business generated after paying for its equipment and data centers.” |
| This quarter | Always | One or two sentences built from the company’s own numbers by fixed templates | “Free cash flow was $22.1B, up 65% from a year ago and up 12% from last quarter. It has grown year over year in 7 of the last 8 quarters.” |
| Learn more | On click | Definition, how it is calculated, why it matters for this kind of company, what to watch for | “Calculated as operating cash flow minus capital expenditure. For hyperscalers, heavy capex can push it down even while the business grows...” |

Rules:

- The “This quarter” sentence describes; it never advises. It states direction, size, comparison with the previous quarter and the same quarter last year, and whether growth is speeding up or slowing down.
- Terms such as YoY, QoQ, TTM, margin, diluted and capex are underlined wherever they appear and show a short definition on hover or tap. All definitions also live on one Glossary page.
- “Learn more” text is written once per metric, with a short extra note per company type where it differs: hyperscaler, semiconductor, software. The company type comes from the SEC industry code, with a manual override.
- All explanation text lives in content files, separate from code, so the owner can edit wording without touching the program.
- The later AI stage adds a fourth layer in the same card. The card layout reserves the place for it.

## Data

Version 1 runs on free data: the SEC’s own filings as the base, with two free services filling the gaps.

| Source | Used for | Cost and limit | Checked how |
| --- | --- | --- | --- |
| SEC EDGAR `companyfacts` | All statement figures for US filers, quarterly and annual | Free, no key, 10 requests per second, needs a contact User-Agent | Fetched directly on 2026-12-24 for Nvidia and Nebius |
| SEC `company_tickers.json` | Ticker and name search | Free | Not fetched yet |
| Alpha Vantage | Quarterly statements for foreign filers; later, analyst estimates | Free key, 25 requests per day | Third-party comparison pages only |
| Finnhub | Current share price for the valuation card | Free key, 60 requests per minute | Third-party comparison pages only |

**What the SEC check showed**

- Nvidia: 627 reported concepts from 10-Q and 10-K filings, through the quarter ending 2026-10-25. Quarterly reports carry both the single quarter and the year-to-date total, and the fourth quarter appears only inside the annual figure.
- Nebius: annual figures only, all from Form 20-F. There are no quarterly facts at all. Figures before 2024 are the former Yandex business, reported in roubles. Revenue for the current business is $117.5M for 2024 and $529.8M for 2025.

**Rules the data layer must follow**

1. One internal set of about 25 named metrics (revenue, cost of revenue, operating income, net income, diluted EPS, operating cash flow, capex, R&D, SBC, cash, short-term investments, debt, inventory, diluted shares, and so on). Each maps to an ordered list of SEC concept names, because companies use different names for the same thing and change them over time. Nvidia’s revenue sits under two different concept names across its history.
2. Single-quarter values are derived, not assumed: use the reported three-month value where one exists, otherwise subtract the previous year-to-date total, and compute the fourth quarter as the full year minus the first nine months. Balance-sheet items are point-in-time and need no derivation.
3. Where the same period is reported more than once, the most recently filed value wins.
4. Periods keep the company’s fiscal label and also carry calendar dates. Nvidia’s fiscal year ends in January.
5. Everything fetched is stored in a local database. A company is fetched once and refreshed at most once a day when its page is opened.
6. Each stored value records its source and filing, so the page can state it.

**Foreign filers (Nebius, TSMC, ASML and similar)**

These companies file annual reports on Form 20-F and quarterly results as press releases on Form 6-K, which the SEC does not turn into structured data. The handling is:

- Annual figures come from the SEC as for any other company.
- Quarterly figures come from Alpha Vantage. Whether Alpha Vantage returns Nebius’s quarters correctly has not been verified and is the first thing the build checks.
- If Alpha Vantage’s quarters are missing or do not match the company’s own press releases, quarters come from a hand-maintained file in the repository, filled from the 6-K results releases. Nebius gets this file in version 1 regardless, covering 2024 Q3 onward, and it is the reference the Alpha Vantage numbers are checked against. A foreign filer with neither source opens in annual view with a banner saying why. The page never invents quarters.
- A small overrides file sets, per company, the date from which history is meaningful and a one-line note. For Nebius: “Figures before the mid-2024 separation from Yandex describe a different business and are hidden.” Its page starts from 2024.
- Figures reported in a currency other than US dollars are shown in the reported currency, labelled, and not converted.

**Known gaps in free data:** revenue by segment, adjusted (non-GAAP) figures, analyst estimates in volume, and historical prices for a valuation-over-time chart. If the SEC data proves too messy, the paid fallback is FMP Starter at about $19 to $29 a month, which must be reconfirmed on FMP’s own pricing page before paying.

## Approaches

The dashboard is one Next.js application with a local SQLite database. The owner left the technology choice to the builder, so this is the builder’s call, not something he chose between.

| Approach | For | Against |
| --- | --- | --- |
| **One Next.js app (TypeScript) with SQLite** (chosen) | One language, one command to run, full control of the dark card design and of the phone layout, server-side fetching fits the SEC’s no-browser-access rule, easy to put behind a tunnel later | Less ready-made tooling for SEC data than Python has |
| Python server (FastAPI) plus a React front end | Mature libraries for SEC filings | Two programs to run and keep in step, for a tool with one user |
| Streamlit, Python only | Fastest to a first working screen | Cannot reach design direction C or a good phone layout; custom explanation cards are awkward |

On the data side, building on the SEC’s free data with a swappable source was chosen over starting on a paid service, because the owner wants no monthly cost unless free data proves insufficient.

## Architecture

One program with four layers, each depending only on the one below it through a fixed contract.

1. **Sources.** One adapter per provider (SEC, Alpha Vantage, Finnhub), all returning the same shape. Swapping in a paid provider means adding one adapter.
2. **Metrics store.** Normalizes what the adapters return into the internal metric set, derives single quarters, computes margins, growth rates and trailing-twelve-month figures, and saves everything in SQLite with its source.
3. **Page data API.** One request per company returns everything the stock page needs: company header, headline tiles, one series per card, data-availability notes. A second request serves search, a third the watchlist.
4. **Interface.** Search, stock page, watchlist and glossary. Chart cards and explanation text read only from the page data API and the content files.

The contract between layers 3 and 4 is a typed description of the page data plus recorded sample files for six test companies: NVDA, MSFT, AMD, SNOW, NBIS and TSM. They cover a January fiscal year, a June fiscal year, a company with inventory, one without, and two foreign filers. The interface is built and tested against these files, so it does not wait for the data layer or for API keys.

Stack: Next.js with TypeScript, SQLite, Tailwind for styling, Recharts for charts, Vitest for tests. API keys and the SEC contact address live in a local settings file that is never committed. The app listens on the local network so a phone on the same Wi-Fi can open it.

## Build stages

The build is one short foundation stage, then five workstreams that run in parallel, then one integration stage. The detailed plan, with complete instructions per workstream, is written after this design is approved.

| Stage | Workstream | Depends on | Needs keys or network |
| --- | --- | --- | --- |
| 0 | Foundation: project skeleton, the page data contract, recorded sample files for the six test companies, the data check on Nebius | Nothing | SEC access; keys for the Alpha Vantage part of the check |
| 1A | SEC adapter and metrics store: concept mapping, quarter derivation, growth and margins, cache | Stage 0 | No, works from recorded SEC files |
| 1B | Alpha Vantage and Finnhub adapters, foreign-filer handling, overrides file | Stage 0 | No to build (recorded responses), yes to verify live |
| 1C | Interface shell: dark theme, search, home screen, watchlist, phone layout | Stage 0 | No |
| 1D | Headline tiles and the 12 chart cards | Stage 0 | No |
| 1E | Explanation content for all cards, the sentence templates, the glossary | Stage 0 | No |
| 2 | Integration: connect the interface to live data, run all six test companies end to end, phone pass, fix what the check finds | 1A to 1E | Yes |

Each workstream owns its own folders, so parallel work does not collide. Each ends with tests that pass against the sample files.

## Decisions made on the owner’s behalf

These were not discussed and can be changed.

- The six headline tiles and the order of the 12 cards.
- The six test companies.
- The valuation card shows current multiples only. A valuation-over-time chart waits for a free source of historical prices.
- Analyst estimates are left out of version 1 and come next, because Alpha Vantage’s 25 requests a day are needed first for foreign filers.
- Nebius history starts in 2024.
- Non-dollar figures are shown unconverted.
- A company’s data refreshes at most once a day.
- The technology stack.

Decisions added after a reviewer read this design as a builder:

- **Stock splits.** EPS and share counts are adjusted for splits in version 1, because the SEC reports them as originally filed and Nvidia’s charts would otherwise show false drops in 2021 and 2024. Split dates and ratios come from the overrides file, seeded for the test companies. Any unexplained jump of more than 40% in share count between quarters is flagged on the card as a possible unadjusted split.
- **Companies that do not report in dollars.** The valuation card is hidden for them, with a note, because mixing a dollar share price with local-currency figures gives wrong multiples.
- **Alpha Vantage quota.** It is spent only when a foreign filer’s page is opened and its stored data is more than 7 days old. The watchlist never spends it. When the daily quota is used up, the page shows stored data with its last-updated date.
- **Companies outside tech.** Banks, insurers and REITs open and show whatever maps cleanly; the rest is listed as not reported. Making them look right is out of scope.
- **No API keys at build time.** The build does not wait for them. Sample files for Nebius and TSMC are recorded in the quarterly shape from their press releases, and the live Alpha Vantage and Finnhub checks move to the integration stage.
- **Running it.** Works on Windows, macOS and Linux with Node 20 or later, started by one command.

**Left to the builder:** file and folder layout, exact database tables, the full list of SEC concept names per metric, chart styling details within the dark card direction, and wording of the explanation text, which the owner reviews after the first build.

**Open before the build starts**

- [ ] The code lives in the private GitHub repository amit1703/stocks-dashboard, connected on 2026-12-24.
- [ ] Free API keys for Alpha Vantage and Finnhub. Not available yet. The owner adds them on his own computer later; the build proceeds on recorded data.
- [ ] Allowed on 2026-12-24: network access from the build environment to \`data.sec.gov\`, `www.sec.gov`, `www.alphavantage.co` and `finnhub.io`.

## Sources

- [SEC EDGAR APIs](https://www.sec.gov/search-filings/edgar-application-programming-interfaces): what `companyfacts` provides, no key required.
- SEC `companyfacts` for Nvidia (CIK 1045810) and Nebius (CIK 1513845), fetched 2026-12-24.
- [Nebius Q3 2026 filing analysis](https://sec-api.io/insights/nebius-group-nbis-q3-2026-earnings-980-8m-revenue-38-7bn-rpo-and-a-12bn-to-13bn-2027-outlook-sec-filing-analysis): foreign private issuer, quarterly results on Form 6-K.
- [FMP pricing summary](https://edgrapi.com/blog/financial-modeling-prep-api-pricing) and [FMP free-plan symbol limit](https://financials.dev/compare/fmp-pricing): third-party pages.
- [Alpha Vantage limits](https://edgrapi.com/blog/alpha-vantage-api): third-party page.
- [Fundamentals API comparison](https://developer.stockfit.io/blog/best-fundamentals-api): third-party page, source for the SEC rate limit and the Finnhub and Alpha Vantage free tiers.
