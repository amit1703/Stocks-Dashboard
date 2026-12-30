# Status

Checked on December 24, 2026. Version 1 runs on live SEC data. No API keys were available, so prices and valuation have not been tried with the real service. Alpha Vantage was first tried later the same day on the owner's Mac, with TSM.

## What you need to do

1. In the project folder: `npm install`, then `cp .env.example .env.local`.
2. Open `.env.local` and fill in `SEC_CONTACT` with your name and email address. Without it no company loads.
3. `npm run dev`, then open <http://localhost:3000>.
4. When you have time, add the two free keys to `.env.local` and start the dashboard again: [Alpha Vantage](https://www.alphavantage.co/support/#api-key) for the quarters of foreign companies and the days of the next reports, [Finnhub](https://finnhub.io/register) for more news.
5. After adding the keys, run `npm run live-check`. It also compares Alpha Vantage's Nebius revenue with the figures taken from the company's releases.

## What works

- Search over the SEC's full list of tickers, by ticker or name.
- The stock page: the price with its daily change, market cap, 52-week range, next report date, valuation multiples, six headline numbers and 11 charts in four groups, two in a row on a wide screen, quarterly and annual, up to 5 years (the choice is kept in the browser), each with a plain sentence and a page that explains it. The latest headlines of the company are at the bottom.
- Nebius: nine quarters, from its results releases (Q3 2024 to Q3 2026), without any key.
- The home page with a few lines of every other screen. Opened with sample data only, in both languages, at desktop and phone size.
- The watchlist, which is kept in `data/app.db` on your computer.
- The glossary, linked in the top bar beside the language. It has three parts: fundamentals, technical, and the market and opinions. A term that a screen shows by name belongs in `content/glossary.json` and `content/he/glossary.json`, and its part is set in `src/explain/terms.ts`.
- Hebrew, with a right-to-left layout, from the button at the top of every page.
- When the SEC cannot be reached, the page shows the stored figures and their date.

Opened in a browser at 1280 px and 375 px on a production build: the home page, the glossary, NVDA, MSFT, AMD, SNOW, NBIS, TSM, AAPL, JPM, SPY and an unknown ticker. None had an error or scrolled sideways. Search, adding to the watchlist, the annual view and the chart tooltip were also tried at 375 px on `npm run dev`. Opening the watchlist does not load the companies in the watchlist, so it costs no Alpha Vantage requests.

- `npm run technical-check` passed on the owner's Mac on December 25, 2026.
- News: SEC filings, Yahoo Finance per company, the Federal Reserve, Nvidia's newsroom, MarketWatch and Trump's posts. All six answered on December 24, 2026, without a key. The Wall Street Journal's market headlines and Yahoo's headlines about the VIX were added and answered on December 25, 2026.

- The strong companies on Fundamentals: checked on December 25, 2026 on live SEC figures of all 30 companies, in both languages, at desktop and phone size. 19 passed.
- The Technical screen: the chart page of a stock with its indicators, levels, trend lines, channel, marks and state in figures. Checked in a browser with real IBM prices from Alpha Vantage's public demo (10 years of daily candles, and 21 sessions of 5-minute bars), at desktop and phone size, in both languages.
- The interesting charts, on live prices from Yahoo Finance on December 25, 2026, under `npm run dev`: all 171 stocks of `bigStocks.ts` had prices, the first scan took about 12 seconds, and 23 stocks stood out. The charts of six of them were looked at. Breakdowns and unusual volume did not occur that day and were seen only on past prices.
- The order of the interesting charts (watchlist, strong companies, the other large stocks folded away) and the marks between the two lists: opened on December 25, 2026 with live prices and live SEC figures under `npm run dev`, in Hebrew at desktop and phone size and in English at desktop size. On a first run the reports arrive a few seconds after the prices.

- Every screen after the fixes of the second content review: opened on December 25, 2026 under `npm run dev` with live prices and SEC figures, in both languages, at desktop and phone size, with SOFI and KO on the Fundamentals pages. The SEC's ticker list was refused where this was checked, so the tickers were filled in by hand and VRT and CDNS were not loaded. Nothing written by Gemini was seen.
- The Investors screen (then called Today), on December 25, 2026: the feeds of the four channels were read for real, by the timer, with no page open. The screen was opened with sample opinions, in both languages, at desktop and phone size.
- Buyers and sellers, a trial screen, on December 26, 2026: opened under `npm run dev` with live SEC reports of eight companies and nine funds, in both languages, at desktop and phone size. The rules were first tried on 429 real Form 4 reports of nine companies. The names of the funds were confirmed on data.sec.gov.
- The quiet design, on every screen: warm grey surfaces with colour only for what went up, went down or stands out in a chart, the Assistant font, one page width of 1200 px (the technical chart alone keeps the width it had, up to 1664 px), the new top bar (the search box also opens with Ctrl K or ⌘K, and folds into a button under 1280 px), and the bar of screens at the foot of a phone. On each screen the name of the screen is small, and the largest words say what happened (interesting charts, news) or name the stock or the screen (investors). The home page and the watchlist have no large words. Rows stand between thin lines, choices are plain words with the chosen one bold, and buttons have a thin frame. The candles and the lines of the technical chart keep their colours. The fundamentals charts keep the blue, orange and teal they had. Motion, all of it off for a reader who asked for less: a small chart draws itself once, the mark of the open screen travels between screens in both bars, the soft surface under the pointer travels between the rows of a list, grey rows and bars stand where a list and a title are on their way, and a figure of the stock page rolls when the reader moves between quarters and years. Opened on December 25, 2026 under `next dev` with sample data only, in both languages at 1440 and 390 px: home, watchlist, interesting charts, strong companies, a stock, the chart page of a stock, news and investors. In Hebrew also: the home page at 1728, 1024, 820 and 375 px, the chart page of a stock at 1728 and 1024 px, and the glossary, the page of one chart and an explanation at 1440 and 390 px. None had an error or scrolled sideways. The travelling surface, the grey rows and the rolling figure were each watched in a browser. Not opened on a real phone, so the bar's place above the home indicator of an iPhone was not seen. Not opened with live data.
- After the first look at the quiet design, on December 25, 2026: the home page opens with the day and the greeting on one small line, and the watchlist with its name alone, both without a sentence about the list. The dashed line of a small chart and the marks on it are blue, and orange is left to the name of what stands out and to the large technical chart. The bars of the fundamentals charts are blue again and less round. A measure on another scale, such as earnings per share or capex as a percentage of revenue, is a line over the bars, with its own scale on the right. The two scales have zero and every tick on the same grid lines. Opened under `next dev` with sample data only, in Hebrew at 1440 and 390 px: home, watchlist, interesting charts, strong companies, a stock, and the page of one chart. In English at 1440 px: home, watchlist and a stock. None had an error or scrolled sideways.
- After the second look, on December 25, 2026: the home page opens with the greeting as its title, the day under it, and the two indexes with wider lines across from it. In the watchlist, what stands out in a chart is under the name of the stock. The news uses the whole width of the page, with the source and the time beside each headline. The dashed line of a small chart no longer needs the stylesheet for its colour. Opened with live prices and headlines under `next dev`: home in both languages, watchlist, news and interesting charts in English at 1440 px, and home, watchlist and news at 390 px. No AI summary was seen with live data, because there was no key.
- In the watchlist, every row has the same columns, whatever its texts are. A tab that stayed open while `npm run dev` was stopped and started again used to keep the old stylesheet under the new screens; it now refreshes itself (`FreshTab`). Reproduced and checked in Chromium on December 25, 2026.
- `start.command`, `restore.command` and the daily backup, on December 25, 2026, on Linux with real git, npm and Next.js: a first start, an update, an update that does not start, a second click, closing the window, a tab that stayed open across an update, and a restore.

- The monthly limit of the AI, on December 25, 2026, under `next dev` with a simulated Gemini, real channels, headlines and prices: the count, the stop at the limit on the investors, news, home and chart screens, and the videos going on after the limit was raised. The summary of the reports was checked only in tests.
- The backlog chart, on December 26, 2026, on recorded SEC figures of the sample companies: shown for Microsoft, Snowflake and Nebius, and left out for Nvidia and AMD, where it is small.

## Not verified

- **The report on the company's release.** Checked only in tests and with a hand-written answer, in Hebrew at desktop and phone size. The SEC gives its filings only to requests with a contact address, so no filing was read by the code itself, and there was no Gemini key. The transcripts and the expectations of Alpha Vantage were tried only for IBM, with its public demo key. Whether it has them for Nebius and CoreWeave is unknown. The price of about 5 agorot is calculated from the longest text that is sent, and was not measured.
- **`start.command` and `restore.command` on a Mac**: the double-click, the shortcut on the desktop, opening the browser, and Hebrew in the Terminal window.
- **How close the estimate of the AI's cost is to Google's bill.** Compare the two after some days of use.
- **What Gemini writes about a video.** Since December 25, 2026 it summarizes real videos on amit's computer. The summary of a video, and the schemas without limits since December 30, were tried only with written answers, because there was no key. How well it tells the speakers of a podcast apart is unknown. `npm run voices-check` tries one video.
- **What the AI says would change a chart, and its Hebrew.** The prompt asks only for that, for no contradiction of the quick look and for no Latin letters, and asks again when some are left. Not tried with the real Gemini since that change.
- **Gemini's answers.** Summaries and translations are tested only on hand-written answers. With a wrong key, Google's real answer was received and explained on the page. The quality of the Hebrew, the time an answer takes and the limits of the free tier are unknown until a key is added.
- **The AI summary of the reports.** Tested only on hand-written answers, because the Gemini key is on the owner's Mac.
- Live answers from Finnhub's news. Prices no longer come from it.
- **The watchlist and the valuation card on live prices.** They now read the candles of the Technical screen. Yahoo Finance could not be reached where this was built, so it was opened with sample prices only.
- The report calendar with a real key. Its format was checked on Alpha Vantage's public demo answer, which lists about 2,300 companies, among them AMD, MSFT, NBIS and TSM but not NVDA.
- **TSM among the strong companies.** It needs quarters from Alpha Vantage, which were not available where this was checked.
- Alpha Vantage beyond TSM. There the page showed 20 quarters up to Q3 2026, with revenue, growth, margins and free cash flow. The figures were not compared with TSM's own reports.
- Opening it from a real phone.
- The figures of companies outside the samples were not compared with their reports one by one.

## Known problems

- **Quarters you add yourself.** Nebius's file `data/manual-quarters/NBIS.json` has to be extended by hand after each results release.
- **Nebius:** EPS and diluted shares are missing for Q4 2024 and Q4 2025, because the releases do not give them. Its P/E therefore stays empty until Q4 2026 is added.
- **Nebius** reports cost of revenue without depreciation, so its gross margin looks high. The page says so.
- **TSM** has no SEC figures after 2024, so its page is two years old without an Alpha Vantage key. The page says so.
- **Right after a stock split**, P/E and P/S are wrong by the split ratio until the company's next quarterly filing, and nothing on the page says so. Adding the split to `data/overrides.json` corrects it.
- **Quarters from Alpha Vantage have no EPS**, so P/E is empty for these companies. Its statements do not include EPS, and its separate earnings report gives adjusted EPS without a currency, which cannot stand next to the SEC's figures. Its share counts are shares outstanding, not diluted. The page says so.
- **Days of the next reports** marked "around" are estimates, and days from the calendar can still be moved by the company.
- **The stock split warning** appears for SEC figures only when a company restated its share counts by a ratio that is not a known split, and for other sources whenever the count jumps by more than 40%.
- **The strong companies** are found by fixed limits, so a company just under one is left out. Debt is taken as the reports name it: a company without a debt figure (PLTR, ANET) passes that check, and its cash is shown in place of cash minus debt. AppLovin is left out because it no longer reports capex, so it has no free cash flow figure.
- **NVDA** did not report capex separately for the first three quarters of fiscal 2023, and **SNOW** its share count for Q1 of fiscal 2025. They show as missing.
- **AMZN** has no R&D figure, because it reports "technology and infrastructure" instead.
- **Banks, brokers and lenders** (SOFI, HOOD, JPM) show revenue net of interest expense, net income and net margin, EPS, shares, P/E and P/S, and a line that says why the rest is missing. They are found by their SEC industry code, when they report no operating profit (`src/server/companyType.ts`). Companies such as Coinbase and BlackRock report one, so they show everything. Insurers show what they report.
- **Funds** such as SPY open with empty cards and a notice.
- A foreign company that reports in dollars, and whose US share stands for several ordinary shares, would get wrong P/S and P/FCF, and possibly a wrong P/E.
- When the newest quarter lacks a figure, the sentence above the chart describes the latest quarter that has it, and that quarter is named beside the title.
- An unknown ticker shows the "not found" page with HTTP status 200.
- **News is sorted by rules**, not by understanding: the kind of source, whether the title names a company you follow, and the age. Stock-picking columns and crypto sites are recognised by their wording or their site, and come after everything else, so a good article among them is easy to miss.
- **News older than the feeds.** A feed holds only its latest items, so after a few days without opening the dashboard some headlines are missing. SEC filings are always complete for 30 days.
- **Fear and sentiment figures.** Only the VIX is shown. CNN's Fear & Greed may not be collected by a program, AAII's site answers automated requests with 403 (tried on December 25, 2026), NAAIM's index needs a paid subscription, and FRED, which has the consumer sentiment of the University of Michigan a month late, forbids scraping and storing.
- **The summary of "All"** with its market-first prompt was checked with live headlines up to the request, and not yet with an answer of Gemini.
- **CNBC and the BLS** refused automated requests, so they are not used. Inflation and jobs figures appear only when an article covers them.

- **Investors** depends on two feeds that YouTube does not document: the list of regular videos of a channel, and its 15 latest entries. If they stop, the page says that channels could not be checked.
- **Investors: Amit Kukreja** is read through the weekly podcast Basis Points, which has other speakers too, because the videos of the main channel are nearly all live streams.
- **Technical: holidays and early closes** are not known to the refresh rule. On such a day the last candle is called unfinished until 16:00 New York.
- **Technical: Anchored VWAP** on the daily chart is computed from daily candles, so it differs slightly from one made of minute bars.
- **Technical: no pre-market or after-hours prices**, and prices are not adjusted for dividends.
- **Technical: volume by price** is an estimate: a candle's volume is spread evenly between its low and its high.
- **Technical: earnings marks** come from Form 8-K, so foreign companies such as TSM have none. For companies with very many filings, such as large banks, the SEC's list reaches back only a year or so.
- **Technical: the price scale** follows the candles, so a line far from the price, such as a 200-week average, can be off the chart. Its value is in the menu of layers.
- **Technical: a line** on the chart is hidden with a mouse or touch, not with the keyboard. The menu of layers and the list of levels do the same with the keyboard.
- **Technical: old prices** that were stored during a session are shown with their date, and the page also says that the session is still open.
- **Technical: the AI reading** is written once a day and once more after the close, so asking again in between gives the same text.

- **Buyers and sellers: the part of the holding** that was sold is an estimate. It counts what the last report of that person lists, and not every report lists all accounts.
- **Buyers and sellers: amended reports** of insiders (4/A) are not read. Shares bought through the stock plan of employees, and shares sold for tax, are recognized by the words of the footnotes, so one with unusual words can still count as a trade.
- **Buyers and sellers: a company with over 100 reports** in six months, such as TSM, is judged by the latest 100, and the screen says so.
- **Buyers and sellers: a fund's report** has names and no tickers. They are matched by name, so a company whose names differ much is missed, or shown without a link.

## Left for later

Analyst estimates, valuation over time, AI commentary on a company's figures, comparing companies, and revenue by segment.

## Output of `npm run live-check`

```text
Share prices: skipped: no key
NVDA: 20 quarters, 5 years | latest FY2027-Q3 | revenue 115,844M USD | price none | ok 9 | partial [freeCashFlow capex] | notReported [] | unavailable [valuation]
MSFT: 20 quarters, 5 years | latest FY2027-Q1 | revenue 92,279M USD | price none | ok 11 | partial [] | notReported [] | unavailable [valuation]
AMD: 20 quarters, 5 years | latest FY2026-Q3 | revenue 13,377M USD | price none | ok 11 | partial [] | notReported [] | unavailable [valuation]
SNOW: 20 quarters, 5 years | latest FY2027-Q3 | revenue 1,735.375M USD | price none | ok 8 | partial [cashDebt shares] | notReported [inventory] | unavailable [valuation] | warn: Some share figures may not be adjusted for a stock split.
NBIS: 9 quarters, 2 years | latest FY2026-Q3 | revenue 980.8M USD | price none | ok 7 | partial [revenueGrowth earnings shares] | notReported [inventory] | unavailable [valuation] | info: Figures before the mid-2024 separation from Yandex describe a different business and are hidden. | info: Nebius reports cost of revenue excluding depreciation, so its gross margin looks higher than that of companies that include it.
TSM: 0 quarters, 5 years | latest FY2024 | revenue 2,894,307.7M TWD | price none | ok 9 | partial [cashDebt] | notReported [sbc] | unavailable [valuation] | info: Quarterly data is not available for this company because it reports to the SEC only once a year. Add ALPHAVANTAGE_API_KEY to .env.local to see quarters. | warn: The latest figures available for this company are for the period that ended on Dec 31, 2024. It may have published newer reports.
NBIS against Alpha Vantage: skipped: no key
```
