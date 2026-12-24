# Fundamentals dashboard

A local web dashboard that shows the fundamentals of US-listed companies as quarterly charts, each with a plain-English explanation. It uses free data only and runs on your own computer.

## Run it

You need Node 20 or later.

```bash
cp .env.example .env.local   # first time only
npm install                  # first time only
npm run dev
```

Open <http://localhost:3000>. From a phone on the same Wi-Fi, open `http://<mac-ip>:3000`.

## Settings

`.env.local` stays on your computer and is never committed.

| Variable | What it is for |
| --- | --- |
| `SEC_CONTACT` | A name and email address, sent to the SEC with every request as it requires |
| `ALPHAVANTAGE_API_KEY` | Quarterly figures of foreign companies |
| `FINNHUB_API_KEY` | Current share price, used by the valuation card |

## Development

| Command | What it does |
| --- | --- |
| `npm run check` | Type check, lint and tests |
| `npm run fixtures:pages` | Rebuild the sample pages in `fixtures/pages` |
| `npm run fixtures:sec` | Record SEC data again into `fixtures/sec` (needs network) |

The design and the implementation plan are in `docs/superpowers/`.
