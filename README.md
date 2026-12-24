# Fundamentals dashboard

A local web dashboard that shows the fundamentals of US-listed companies as quarterly charts, each with a plain-English explanation. It uses free data only and runs on your own computer.

## Run it

You need [Node](https://nodejs.org) 20 or later. In the project folder, the first time only:

```bash
npm install
cp .env.example .env.local
open -e .env.local           # on a Mac; any text editor works
```

Fill in `SEC_CONTACT` with your name and email address, and save. Then, every time:

```bash
npm run dev
```

Open <http://localhost:3000>. From a phone on the same Wi-Fi, open `http://<mac-ip>:3000`; `ipconfig getifaddr en0` prints the address of a Mac. Stop the dashboard with Ctrl+C.

After a change to `.env.local`, stop it and start it again.

## Settings

`.env.local` stays on your computer and is never committed.

| Variable | What it is for |
| --- | --- |
| `SEC_CONTACT` | A name and email address, sent to the SEC with every request as it requires. The only setting that is needed |
| `ALPHAVANTAGE_API_KEY` | Quarterly figures of foreign companies. Nebius works without it |
| `FINNHUB_API_KEY` | Current share price, used by the valuation card, and more news about the companies in the watchlist |

## News

The home page shows news beside the watchlist: filings and articles about the companies in it, and news about the economy, politics and AI. It updates when you open the page, at most once every 30 minutes, and when you press Refresh. It needs no key.

The sources are in `src/news/sources.ts`, the words that decide what counts as macro, policy or AI are in `src/news/topics.ts`, and the order of the stories is decided in `src/news/rank.ts`.

## Hebrew and English

The button at the top of every page switches between them, and the choice is remembered in the browser. English is the default. Hebrew pages read right to left; only time in the charts still runs left to right. News headlines stay in the language they were published in.

| To change | Edit |
| --- | --- |
| Explanations and the glossary | `content/` for English, `content/he/` for Hebrew |
| Text of the interface | `src/i18n/messages.ts` |
| Names of metrics and cards | `src/i18n/labels.ts` for Hebrew, `src/contract/ids.ts` for English |
| Sentences about the latest figures | `src/explain/phrases.ts` |

The server writes its notes in English, and `src/i18n/notes.ts` holds the Hebrew for each. A new note without one is shown in English.

## Development

| Command | What it does |
| --- | --- |
| `npm run check` | Type check, lint and tests |
| `npm run fixtures:pages` | Rebuild the sample pages in `fixtures/pages` from the recorded SEC data (offline) |
| `npm run fixtures:sec` | Record SEC data again into `fixtures/sec` (needs network) |
| `npm run live-check` | Load the sample companies from the live sources and print one line for each. Add tickers to check others: `npm run live-check -- AAPL` |
| `DATA_MODE=fixtures npm run dev` | Run on the sample pages, without network |

What works and what is still open is in [docs/STATUS.md](docs/STATUS.md). The design and the implementation plan are in `docs/superpowers/`.
