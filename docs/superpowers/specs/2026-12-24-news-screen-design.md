# News screen design

One place that shows what changed since the last visit, at the companies in the watchlist and in the market, instead of searching the web.

## Decisions

- **The owner's:** news beside the watchlist, for starred companies plus the economy, politics, wars and AI; fetched on opening or with a button; the first version without AI.
- **The builder's:** the sources, a 30-minute limit on automatic updates, 7 days of stories and 30 days of filings, only those of Trump's posts that can move the market, and English text.

## Approaches

| Approach | Trade-off |
| --- | --- |
| **Official feeds and one feed per company, sorted by rules** (chosen) | Free and traceable to a source; the order is only as good as the rules |
| A paid news service | Cleaner data, from about $29 a month |
| AI summary from the start | Reads better, costs money, and sends articles to a third party, which Finnhub's terms may not allow |

## Sources

| Source | For | Note |
| --- | --- | --- |
| SEC submissions | Filings, except insider trades | Needs `SEC_CONTACT`, as elsewhere |
| Yahoo Finance RSS | Articles per company, and the market through `^GSPC` | No key. Its terms ask for unmodified text, attribution and a link |
| Finnhub | More articles per company | Only with a key |
| Federal Reserve, Nvidia newsroom | Their own statements | No key |
| MarketWatch | Market headlines | Kept only when about macro, policy or AI |
| trumpstruth.org | Trump's posts | An archive run by Defending Democracy Together |

Rejected: Alpha Vantage news (marked premium in its documentation), Google News (its terms forbid automated collection), CNBC and BLS (refused automated requests), NewsAPI (24-hour delay on the free plan).

## Rules

- A source that fails is named at the bottom and never blocks the others. Stored news stays.
- Titles and summaries are shown as published, with their source, time and link. Articles are not copied.
- Articles whose titles share at least half of their words within 48 hours are one story.
- "New" means first seen since the previous visit. Opening again within 30 minutes is the same visit.
- Removing a company from the watchlist hides its news.

## Later

A daily AI summary, after about a week of use, if the owner still wants it.
