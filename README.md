# Stocks dashboard

A local web dashboard that shows the fundamentals of US-listed companies as quarterly charts, each with a plain-English explanation. It uses free data only and runs on your own computer.

## Run it

You need [Node](https://nodejs.org) 20 or later. In the project folder, the first time only:

```bash
npm install
cp .env.example .env.local
open -e .env.local           # on a Mac; any text editor works
```

Fill in `SEC_CONTACT` with your name and email address, and save. Then, on a Mac, double-click `start.command`. The first time it puts a shortcut on the desktop. It gets the newest version, prepares it, starts the dashboard, opens the browser and prints the address for a phone on the same Wi-Fi. Closing its window stops the dashboard.

- Preparing takes a minute or two, only after an update. It runs the built site and not `npm run dev`, so the screens open faster.
- Without a connection it starts the version that is already there. It never touches changes that you made in the folder; when they block an update, it says so. Only a `package-lock.json` that npm rewrote is set aside, with `git stash`.
- When a new version does not start, it goes back to the last one that did, and stays there until a newer one arrives.
- The details of the last start are in `.start/log.txt`. The code is in `scripts/start/`.

Without a Mac, or for development, use `npm run dev`, open <http://localhost:3000>, and stop it with Ctrl+C.

After a change to `.env.local`, stop it and start it again.

The watchlist and everything that was loaded are in `data/app.db`. Styles are read only from `app/` and `src/` (see the top of `app/globals.css`), so that writing to this file does not rebuild the open pages. Keep class names in these two folders.

## Backup

While the dashboard runs, it copies `data/app.db` once a day to `stocks-dashboard-backups` in your home folder. It keeps the last seven copies, and one of each of the four weeks before. The keys in `.env.local` are not in it. The copies are on the same computer, so they help when the project or its data is deleted or damaged, and not when the computer is lost. The code is in `src/server/backup.ts`.

To bring one back, stop the dashboard and double-click `restore.command`. What was there before is kept in `data/`, under a name with `before-restore`.

## Settings

`.env.local` stays on your computer and is never committed.

| Variable | What it is for |
| --- | --- |
| `SEC_CONTACT` | A name and email address, sent to the SEC with every request as it requires. The only setting that is needed |
| `ALPHAVANTAGE_API_KEY` | Quarterly figures of foreign companies, the days of the next reports, and the expectations and the call in the AI summary. Nebius's quarters work without it |
| `FINNHUB_API_KEY` | More news about the companies in the watchlist |
| `GEMINI_API_KEY` | An AI summary for each news category and for the reports of a company, headlines in Hebrew, the AI's note on what would change a chart, and the whole Today screen |
| `GEMINI_MODEL` | Another Gemini model than the default, `gemini-3.5-flash-lite` |
| `VIDEOS_A_DAY` | The most videos the Investors screen summarizes in 24 hours. Without it there is no limit; with a free Gemini key use `12` |
| `TWELVEDATA_API_KEY` | Prices, asked for only when Yahoo Finance does not answer |

## Screens

The menu has Home, Watchlist, Fundamentals, Technical, News, Investors and Buyers, and each always leads to the same place: Fundamentals to the strong companies and Technical to the interesting charts. The glossary is at the top of every page, beside the language. On the page of a stock, two buttons beside its name move between its fundamentals and its chart.

Search finds a company by its ticker, by its name, and for the well-known ones also by its name in Hebrew. The Hebrew names are in `src/companies/otherNames.ts`. Every screen shows the same short name for a company: from the two lists of large companies, from `src/companies/names.ts`, or else the SEC's name without "Inc" and the like.

## Home

The home page is a short picture of the other screens, and each part leads to its own. It opens with a greeting by the time of day and a line about your watchlist and its next report, made from the figures by fixed rules in `src/ui/home/today.ts`. Under it: how the S&P 500 and the Nasdaq moved, the three stocks of your watchlist that moved most on the last trading day, up to three charts that stand out, where the investors you follow agree and differ, and three headlines. The charts are only of your watchlist and of the strong companies. Reports of the coming two weeks get a part of their own. The code is in `src/ui/home/`.

- Every part shows at once what is stored, and loads on its own, so a slow source holds up only its own part.
- Opening it sends almost nothing to Gemini. The opinions are the ones that the Investors screen had written. In Hebrew, headlines that were already translated come first, and only when there are fewer than three are the missing ones translated.
- Company filings and stock-picking columns are left out of the headlines here. They are on `/news`.

## Watchlist and prices

The whole site has one price for a stock: the last close of its daily candles, from Yahoo Finance, which is the latest price while the market is open. The watchlist shows what is stored at once, and then loads prices that are too old, by the same rule as the Technical screen: at most every 15 minutes while the US market is open, and every 12 hours otherwise. The code is in `src/server/prices.ts`.

A stock whose chart stands out now has a few words about it, such as "Close to a breakout", which lead to that chart.

The list can be sorted by your own order, by daily change or by the next report. "Change order" moves companies up and down in your own order.

The day of the next report comes from Alpha Vantage's calendar, one request a day for all companies. For a company that is not in it, or without a key, the day is estimated from the results the company published a year ago, by its SEC filings, and is shown as "around". Foreign companies have no such filings, so without a key they have no day. The code is in `src/server/reports.ts`.

## Fundamentals

`/stock` checks a fixed list of 30 large technology and AI companies and shows the ones with strong results: growing revenue, good or improving margins, positive free cash flow and reasonable debt. The companies that did not pass are folded under the list, with the reason. The list is in `src/strength/techCompanies.ts`, and the limits are constants at the top of `src/strength/strength.ts`. After changing a limit, update the sentence `strong.rules` and the reasons in `checks` in `src/i18n/messages.ts`.

The figures come from the same company pages as `/stock/NVDA`, at most four companies at a time, and a company is loaded again only when its stored page is more than three days old. TSM reports to the SEC only once a year, so it is on the list only with an Alpha Vantage key, and takes 3 of its 25 daily requests once a week.

In both opening lists and in the search results, a check marks the stocks of your watchlist, and a plus adds another one.

### The page of a stock

`/stock/NVDA` opens with the price and the next report, and with the four checks of the strong companies (growth, profitability, cash flow and debt), for every stock and without AI. They come from `src/strength/strength.ts`, so there is one rule for both screens; their wording is `checks` in `src/i18n/messages.ts`. Under them are the market cap, 52-week range and valuation multiples, then the figures of the latest period, which lead to their charts. Then come the AI summary and the charts of each question (growth, profitability, cash, balance sheet), two in a row. On a phone each question opens with one chart, and a button opens the others. Which charts belong together, and which comes first, is decided by the order in `src/ui/stock/groups.ts`.

A bank, broker or lender shows only the figures that fit one, and its cash flow and debt are not checked; the rule is in `src/server/companyType.ts`.

The sentence above a chart says where the company stands without repeating the figures. A small change reads as almost none: under a tenth for growth rates, and under one point for margins. The rules are in `src/explain/sentences.ts`, and the wording is in `src/explain/phrases.ts`.

Above the charts, a button asks Gemini for a summary of the latest reports: what is behind the results of the four checks, then growth, profitability, cash, balance sheet, and what to check next. It gives no rating of its own, so it cannot disagree with the checks.

- It is written only when you press the button, and is stored until the figures change, so opening the page again costs nothing.
- The model gets the figures of the last eight quarters and the results of the checks, as the page shows them. It gets no company name, price or news. Valuation is left out, because it changes every day.
- A figure that is not in what the model got makes the server ask once more, and a part that is still wrong is left out. Latin letters in a Hebrew answer also make it ask once more. This catches invented figures, not a real figure under the wrong name, so each heading leads to its charts.
- The prompt is in `src/review/review.ts`; raise `REVIEW_VERSION` with it.

The same button also brings what happened in the latest report, from what the company itself published: a few sentences in the summary, and under "More details" the figures that the company puts forward, such as ARR or contracted power, and an analysis of its forecasts, what drove the results, what the management stressed and the weak points.

- The texts are the results release and its first attachment, from the SEC, and the transcript of the call when `ALPHAVANTAGE_API_KEY` is set and has it. They are public, and are sent to Google with the company's name in them. They need `SEC_CONTACT`.
- A US company marks its results filing. A foreign one, such as Nebius, does not, so the largest of its recent 6-K filings that reads like results is taken.
- A figure that is not in the texts removes the part it is in, and a key figure must stand in words that are really there. This does not catch every mistake, so the release is linked.
- With an Alpha Vantage key, revenue and EPS stand next to what analysts expected. A new report takes up to three of the 25 daily requests: two for the expectations and one for the call.
- It is stored until the next release. By the prices of December 2026 it costs about 5 agorot with the default model, and twice that when the model has to be asked again. It counts towards the monthly limit. The texts are cut at the lengths in `LONGEST`, in `src/review/report.ts`, where the prompt is too; raise `REPORT_VERSION` with it.

The backlog chart shows signed revenue that is still to come (remaining performance obligations). It is left out when it is smaller than the revenue of one quarter. Nebius's backlog is typed in `data/manual-quarters/NBIS.json`, so it has to be added there after each report, like its other quarters.

Up to five headlines about the company are at the bottom of this page. They come from the company's SEC filings, Yahoo Finance and Finnhub, also for a company that is not in the watchlist, and are fetched at most every 30 minutes.

## News

`/news` shows filings and articles about the companies in your watchlist, and news about the economy, politics and AI. It updates when you open the page, at most once every 30 minutes, and when you press Refresh. It needs no key.

The sources are in `src/news/sources.ts`, the words that decide what counts as macro, policy or AI are in `src/news/topics.ts`, and the order of the stories is decided in `src/news/rank.ts`. Stock-picking columns, articles made by a program and crypto sites come after all other stories; the words and sites are at the top of that file. A filing stands beside the news of its day and not above it. Of Trump's posts, those about the economy, trade, technology or a company in your watchlist are shown; the words are in `src/news/posts.ts`.

Under the summary of "All" is one row about the whole market: the last daily move of the S&P 500 and the Nasdaq, and the VIX, the volatility that traders expect, compared with its own last year. The prices come from Yahoo Finance by the same rule as all prices, and each figure has its day. The code is in `src/server/market.ts`. CNN's Fear & Greed and AAII's investor survey are only links, because CNN does not allow programs to collect its index and AAII's site refuses them.

### Summaries and translation

With `GEMINI_API_KEY`, each filter of the news gets a short summary, and on Hebrew pages the headlines and descriptions are translated. Without it the news works as before.

- Every point of a summary links to the stories it is based on. A point without a story, or with a figure that its stories do not contain, is dropped. That catches invented figures, not every mistake, so check the source.
- The model sees headlines and short descriptions, not whole articles.
- The summary of "All" is the wide picture of the market. It gets the stories about the market first (`isAboutMarket` in `src/news/topics.ts`), and a point about one followed company never opens it and appears at most once.
- Results are stored in `data/app.db`. A summary is written again only when its stories change, and a headline is translated once.
- The titles, descriptions, publishers and dates of public news are sent to Google, with the tickers of your watchlist that each story mentions. On the free tier Google uses what it receives to improve its products; on the paid tier it does not. Articles from Finnhub are not sent, because its terms do not allow it, so they are not in the summary and stay in English.
- The headlines at the top of the screen are translated first, 10 of them, and the rest follow in batches of 30. Once Hebrew has been used, new headlines are translated when they arrive, also while the page is in English.
- The 60 most important stories are translated ahead, and any other when it comes on the screen, so what nobody looks at costs nothing. Until then it says that it is waiting. Articles from Finnhub, and a headline that Gemini twice did not translate, stay as published and say so. Under "Also in", titles stay in English. The original headline is one press away.
- The headlines on the page of a stock are translated when it is opened in Hebrew, at most five at a time.
- After an error, for example when the limit is used up, the page says why, and the next attempt is 10 minutes later, or at once with "Try again". The summary and the headlines wait separately.
- A Hebrew answer that comes in English is asked for once more, and English is never stored as Hebrew.

The prompts are in `src/news/summarize.ts` and `src/news/translate.ts`.

## What the AI costs

`/ai-cost`, linked in small letters under every page, shows about how much Gemini cost this month, on what, and the monthly limit, which starts at 25 shekels and is changed there.

- Every request to Gemini goes through `liveGenerate` in `src/server/gemini.ts`. It is counted by the tokens Google reports with the answer, at the prices in `src/ai/prices.ts`, which have to be updated by hand when Google changes them. A model that is not in the list counts at the highest price.
- It is an estimate: a fixed rate for the dollar, no VAT, and free use on a free key is counted as if it were paid. An answer that did not arrive in time is counted by a guess. What `npm run voices-check` sends is not counted, nor is anything from before the counting started.
- A request that does not fit in what is left of the limit is not sent, and then nothing else is either. The screens say so and keep showing what is stored. A higher limit resumes the videos at once, and so does a new month. A video is expected to cost as much as one of an hour, so a much longer one can pass the limit by a little.

## Investors

`/investors` shows what a few investors say in their YouTube videos of the last 30 days: where they agree and differ, and a table of who thinks what: a row for the whole market and one for each stock, with a column for each person. A row opens to the reasons. The same by person is folded, and opens on the person's name. Every opinion names the person and links to the video, for a stock to the moment in it. The screen starts with the people in `src/voices/people.ts`; the others are added on the screen. The screen needs `GEMINI_API_KEY`.

- **Latest videos**, under the general picture, are the newest videos of everyone together, seven at first and up to 20: who, when, a summary and the stocks. A new video is there also before it has a summary. Opening one marks it as seen, and so does the button beside it. Notes from before December 30, 2026 have no summary, so their first points stand in its place.
- **It works by itself.** While the dashboard runs, also with no page open, it checks the channels every half hour and summarizes each new video once. The timer starts in `instrumentation.ts`. After a break it catches up on the videos of the last 10 days.
- **A video counts for 30 days**, on this screen and on the pages of the stocks. Until 90 days what it said about a stock is still on the page of that stock, folded under what was said before. Then it is deleted with its summary. A video that you added by hand stays, and counts, until you remove it. Only videos of the last 10 days are ever summarized on their own, so an old one is never paid for again. These numbers are at the top of `src/server/voices.ts`.
- **Add a YouTuber** takes a link to a channel, or to any of its videos, and follows the channel. A channel with more than 40 videos a month is added only after you saw what it costs.
- **The switch** beside each person turns the following off and on. Off, nothing new is summarized, and the summaries stay on the screen until their 30 days are over. On, the videos of the last 10 days are summarized. "Remove investor", under the person's name, takes someone off the screen; the summaries stay stored until they are deleted by their age.
- **Add a video** takes a link to one video, of any age. It counts in the views of its person, with its full date, until you remove it. Someone who is not in the list is added with the switch off, so only that video is summarized. Reading the links is in `src/voices/link.ts` and `src/voices/lookup.ts`, and needs no key.
- **Remove video**, beside each video under a person's name, is for one that was analyzed badly or should not count. It leaves the table, the general picture and the pages of the stocks, and is not found again. Undo brings it back with its summary; adding its link has it analyzed anew.
- New videos come from YouTube's own feed of each channel, without a key. Only regular videos are read, no Shorts and no live streams.
- Gemini gets the public address of the video and watches it itself. Nothing about you or your watchlist is sent. On the free tier Google uses what it receives to improve its products.
- There is no daily limit by default. The free tier of Gemini allows 8 hours of YouTube video a day, so with a free key set `VIDEOS_A_DAY=12` in `.env.local`. Videos are then sent a minute apart, and when the limit is reached the page says so and the work goes on later. When prepaid credit is used up the page says that too; Google does not move such a key to the free tier by itself.
- On the paid tier, four people with about 45 videos a month cost up to about $2 a month with the default model, by the prices of December 2026. That is about 3 cents for a video of 20 to 30 minutes; one of an hour costs about twice as much.
- A video that fails is tried again after half an hour, and then less and less often. "Check now" tries at once. When only the general picture fails, new videos go on, and the page says that the picture is an older one. What Gemini answered is in `.start/log.txt`.
- The schemas in `src/voices/` have no `maxItems` or lists of ids. Google refuses a schema with many limits inside each other, and the one of the picture was refused once six people were in it.
- Hebrew that the model wrote in English is translated from the English of the notes, without watching the video again, also in notes that are already stored. English is never stored as Hebrew. The code is in `src/voices/hebrew.ts`.
- The model can misunderstand, or mix up who said what when several people talk. A point of the general picture is dropped when it has no video, or a figure that the notes of its videos do not contain.
- `npm run voices-check` summarizes the newest video of the first person in the list and prints the result, without storing it.

On the page of a stock, beside its news at the bottom, is what these people think of it: bullish or bearish, and why. What they said before that, up to 90 days back, is folded under each one. It comes from the stored summaries, so it costs nothing.

The prompts are in `src/voices/watch.ts` and `src/voices/picture.ts`, and the limits are constants at the top of `src/server/voices.ts`.

## Buyers and sellers

`/buyers` is a trial screen. It shows what people did with real money, by two public records of the SEC, and what each may mean. It needs `SEC_CONTACT`, uses no AI and costs nothing.

- **Company insiders**: what the managers and directors of the companies in your watchlist bought and sold on the market in the last six months (Form 4). Shares received as pay, monthly purchases of the employee plan and sales that pay the tax on shares do not count. The rules for what stands out are constants at the top of `src/buyers/verdict.ts`; after changing one, update `content/buyers.json` and `content/he/buyers.json`, which `/buyers/learn` shows.
- **Big funds**: what the funds of `src/buyers/funds.ts` held at the end of the last quarter against the one before (Form 13F). To add a fund, add its number at the SEC (CIK) there. Changes are counted in shares and not in value, and splits are taken into account. Options are only mentioned.

A report is read once and kept in `data/app.db`. The list of new reports is checked every 12 hours for companies and once a day for funds. The first visit takes a minute or two with a long watchlist.

To remove the screen, delete `app/buyers`, `app/api/buyers`, `src/buyers`, `src/ui/buyers`, `src/server/buyers.ts`, `src/explain/buyersContent.ts` and `fixtures/buyers.json` with their tests, and the entry `buyers` in `src/ui/shell/NavLinks.tsx`, `src/ui/shell/icons.tsx` and `src/i18n/messages.ts`.

## Technical

`/technical` looks through your watchlist and a fixed list of about 170 large stocks and shows the ones whose daily chart stands out: those that broke through a level or a long average in the last five trading days, those next to one, and those with unusual volume or a strong rise. Your watchlist comes first, then the strong companies of Fundamentals, and the rest are folded under one heading. The reports that say who is strong load in the background, at most once an hour. The list is in `src/technical/bigStocks.ts`, and you can edit it. Each stock is one request to Yahoo Finance, at most four at a time, and only when its stored prices are too old. The first visit of a day therefore takes a while: the page shows the stocks found so far and how many were checked, and the list grows on its own. `/api/technical/interesting?stored=1` answers only from stored prices and asks Yahoo for nothing.

`/technical/NVDA` is the chart page of a stock: daily, 4-hour and 1-hour candles with averages, support and resistance, volume, volume by price, CCI, trend lines and a channel. An E marks the days on which the company reported its results, by its SEC filings. The Layers button above the chart shows and hides each one; trend lines, the channel and pivots start hidden. A stock opened from the interesting charts (`?view=setup`) shows only what was found: the line, its touches by number and, in words, the breakout or how far it is. "All layers" brings the rest. Any other stock opens with a quick look: its long trend, short term, volume and place in the year in four words, the nearest support and resistance with their distance from the price, and what a close beyond them would mean. A level that is old or hardly tested is marked as weak: it is in the list, and nothing calls it the nearest (`levels.ts`). A trend line or a channel is drawn and named only when it is clear, which is about one stock in seven. The choice between the quick look and all layers is kept for the next stock. The button at the corner of the chart fills the screen, and Escape leaves it. The words come from `outlook.ts`. This is the only summary on the page; the figures behind it are under the chart, folded behind "Details", and those of a single candle appear over the chart when you point at it. What was found is drawn in orange in both, whatever Layers says. Click a line, a level or the volume on the chart to hide it. The arrow beside support and resistance in Layers opens the list of levels, where each is turned on or off by itself. Double-click or right-click a candle to start an Anchored VWAP there, or choose it in Layers and then press a candle; with the keyboard, the arrow keys move from candle to candle and Enter chooses one. Levels can also be added. These choices are stored in `data/app.db`.

- Prices come from Yahoo Finance, without a key. Yahoo documents no such service, so it can stop answering. The page then shows the stored prices with their date, or uses Twelve Data when `TWELVEDATA_API_KEY` is set.
- Prices are fetched when a page is opened: at most every 15 minutes while the US market is open, and every 12 hours otherwise.
- The AI says only what would change the picture, and gives no verdict of its own. It is told what the quick look says, so that it does not contradict it. It is written only when you press its button. It sends the figures shown on the page to Google, never the candles, and is stored for the day.

Every drawing follows a fixed rule. The rules are in `src/technical/`, and the defaults are constants at the top of each file:

| To change | Edit |
| --- | --- |
| How levels are grouped, and how old touches count | `levels.ts` |
| When a trend line counts as broken or touched | `trendlines.ts` |
| What counts as a breakout, close to one, strong momentum and so on | `setups.ts`, and the sentence under each group in `src/i18n/messages.ts` |
| Colours, line widths, and what is shown at first | `src/ui/technical/overlays.ts` |
| Rows of volume by price | `src/ui/technical/volumeProfile.ts` |
| Lengths of the averages and of CCI | `assemble.ts` |
| The prompt of the AI | `opinion.ts`; raise `OPINION_VERSION` with it |

After changing a rule, update its description in `content/technical/` and `content/he/technical/`.

## Hebrew and English

The button at the top of every page switches between them, and the choice is remembered in the browser. English is the default. Hebrew pages read right to left; only time in the charts still runs left to right. News headlines are translated only with a Gemini key.

| To change | Edit |
| --- | --- |
| Explanations and the glossary | `content/` for English, `content/he/` for Hebrew |
| Text of the interface | `src/i18n/messages.ts` |
| Names of metrics, cards and periods | `src/i18n/labels.ts` for Hebrew, `src/contract/ids.ts` for English |
| Sentences about the latest figures | `src/explain/phrases.ts` |

The server writes its notes in English, and `src/i18n/notes.ts` holds the Hebrew for each. A new note without one is shown in English.

## Development

| Command | What it does |
| --- | --- |
| `npm run check` | Type check, lint and tests |
| `npm run fixtures:pages` | Rebuild the sample pages in `fixtures/pages` from the recorded SEC data (offline) |
| `npm run fixtures:sec` | Record SEC data again into `fixtures/sec` (needs network) |
| `npm run live-check` | Load the sample companies from the live sources and print one line for each. Add tickers to check others: `npm run live-check -- AAPL` |
| `npm run technical-check` | Check the price sources, the Technical pages and the AI reading, one line each. `npm run technical-check -- AAPL` checks another stock |
| `DATA_MODE=fixtures npm run dev` | Run on the sample pages, without network |

What works and what is still open is in [docs/STATUS.md](docs/STATUS.md). The design and the implementation plan are in `docs/superpowers/`.
