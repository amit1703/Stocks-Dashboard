# Technical screen design

A second way to look at a stock, next to its fundamentals: a candle chart with the owner's indicators, automatic support and resistance, trend lines and a channel, and an AI reading of the computed figures.

> **Changed on December 25, 2026, after the owner used it.** By VWAP the owner meant volume by price. The session VWAP and the automatic VWAP anchors are removed, and the chart draws volume by price for the candles on the screen. An Anchored VWAP exists only where the owner clicks a candle. The chart draws the two nearest levels on each side, and trend lines, the channel and pivots start hidden. A level is a thin line at its price, thicker when it is strong, with a label at the left edge; there are no bands. A click on a line, a level or the volume hides it. Where the text below differs, this note holds.

## Decisions

- **The owner's:** prices from Yahoo Finance. Daily candles as the main view, with 4-hour and 1-hour candles, and nothing finer. The same open-page design as the rest of the site. The top bar stays simple, with one more link for Technical. The Technical screen covers the watchlist and any searched ticker. Indicators: 200-day SMA, 200-week SMA, 21-day EMA, 9-day EMA, volume, CCI, VWAP, Anchored VWAP. Support and resistance on the candles, trends and channels. An AI opinion on the figures.
- **The builder's, open to change:** the chart library, every rule and default below, and the routes.

## Price history: what the free sources give

Checked on December 24, 2026, on each provider's own pages, and tested where marked.

| Source | Daily history | Intraday | Limit | Key | Result |
| --- | --- | --- | --- | --- | --- |
| **Yahoo Finance chart endpoint** `query1.finance.yahoo.com/v8/finance/chart/<T>` | 10 years, split-adjusted (tested: NVDA 2,513 bars, both splits listed) | 5-minute bars for 60 days, 1-minute for 8 days, hourly for 730 days (tested) | Not published | None | **Chosen as the default.** Unofficial: Yahoo documents no API, so it can change without notice |
| **Twelve Data** `api.twelvedata.com/time_series` | 5,000 bars per request, about 20 years (tested with its demo key on AAPL) | 5,000 five-minute bars, about 3 months (tested) | 800 requests a day, 8 a minute; personal use only (pricing page) | Free, by sign-up | **Chosen as the fallback**, used only when a key is set and Yahoo fails |
| Alpha Vantage `TIME_SERIES_DAILY` | Free keys get only the latest 100 bars. Its documentation: "The 'full' outputsize is available to premium keys" | Marked premium, as is its VWAP function | 25 requests a day | The owner has one | Rejected: 100 bars cannot give a 200-day average. Weekly history is free, but daily bars are needed anyway |
| Finnhub `/stock/candle` | Not on the free plan, by Finnhub's own answer in its GitHub issue 546. Its documentation page could not be read by a program | | | The owner cannot sign in | Rejected |
| Tiingo | 30+ years on the free plan | Not confirmed for the free plan | 50 requests an hour, 1,000 a day, 500 symbols a month | Free, by sign-up | Not needed; a possible third source |
| Stooq | Could not be checked: it refuses automated readers | | | | Not used |

Tested from the owner's Mac through a browser. The server-side request from Node was not tested; Task 16 does that. Paid plans are not needed.

One daily request per ticker covers everything except intraday: weekly candles are built from the daily ones, so the 200-week average needs no second request. Ten years of daily bars hold 520 weeks.

## VWAP and Anchored VWAP

- **VWAP** resets every session, and is shown on the 4-hour and 1-hour charts. For the last 60 days it is computed from 5-minute bars, which Yahoo keeps for that long, and read at the end of each candle; those bars are never shown as a chart. Before that it is computed from the hourly bars, which is coarser. A daily candle has one VWAP value, which is not a line, so the daily chart has none.
- **Anchored VWAP** on the daily chart is computed from daily bars: the running sum of typical price times volume, divided by the running volume, from the anchor day on. Typical price is (high + low + close) / 3. This is the same input a charting platform uses for an Anchored VWAP on a daily chart, so the line should match what the owner sees elsewhere on that timeframe. It differs slightly from one computed on minute bars.
- **Automatic anchors:** the first session of the year, the 52-week high, the 52-week low, and the session that reacted to the latest results (from the SEC's 8-K filings with item 2.02; missing for foreign companies). **The owner's anchors:** click a candle and choose "Anchor VWAP here". They are stored per ticker. On the 4-hour and 1-hour charts the anchors that fall inside the hourly history are drawn too, computed from the hourly bars.

## Timeframes

| Timeframe | Bars | Shows |
| --- | --- | --- |
| Daily (default) | 5 years shown, 10 used for the averages | 200-day and 200-week SMA, 9 and 21 EMA, volume, CCI, Anchored VWAP, levels, trend lines, channel |
| 4 hours | About 2 years, two candles a session (09:30 and 13:30 New York) | VWAP, Anchored VWAP, 9 and 21 EMA of 4-hour bars, volume, CCI, levels |
| 1 hour | About 2 years (Yahoo keeps 730 days; tested: 5,094 NVDA bars) | The same, on hourly bars |

Hourly bars come in one more request per ticker, and the 4-hour candles are built from them. There is no weekly chart; the 200-week average is drawn on the daily one.

Trend lines and the channel are computed and drawn on the daily chart only.

## Rules

Every automatic drawing follows a fixed rule, so the same data always gives the same picture. "ATR" is the 14-day average true range, a measure of how far the stock moves in a day.

**Indicators.** SMA: plain average of closes. EMA: seeded with the SMA of the first n closes, then `close × k + previous × (1 − k)` with `k = 2 / (n + 1)`. CCI(20): `(TP − SMA20 of TP) / (0.015 × mean deviation)`, with reference lines at +100 and −100. Volume: bars coloured by the candle, with a 50-day average line.

**Pivots.** A pivot high is a bar whose high is above the highs of the `k` bars before it and not below the highs of the `k` bars after it. Pivot lows mirror this. `k` is the sensitivity: 3 (more), 5 (default), 8 (fewer). A pivot is known only `k` bars after it happens.

**Support and resistance.**
1. Take the pivots of the last 500 daily bars, about two years.
2. Sort them by price. A pivot joins the group below it when it is within the tolerance of that group's average and the group stays narrower than twice the tolerance. Tolerance is the larger of half the ATR and 0.5% of the last close.
3. A group with at least two pivots is a level. It is drawn as a zone from its lowest to its highest pivot, with a line at the average.
4. Score: each touch counts `0.5 ^ (age in bars / 250)`, so a touch a year old counts half.
5. Zones wholly below the last close are support, wholly above are resistance; a zone that contains the close is listed as "at price". Up to four per side are kept, by score, within 25% of the price.

Tried on IBM's history with the defaults: four supports and four resistances, each 2 to 8 touches and none wider than 3% of the price.

**Trend lines.** An uptrend line joins two pivot lows, the later one higher; a downtrend line joins two pivot highs, the later one lower. The two pivots are at least 10 bars apart, inside the last 250 bars. A line is valid when no close since its first pivot is on the wrong side by more than half the ATR, and its value today is within 15% of the price. Among valid lines the one with the most pivots within a quarter of the ATR wins; ties go to the longer line. At most one of each kind is drawn. A broken line disappears.

**Channel.** A straight line fitted by least squares to the last 120 daily closes (60 and 250 are the other choices), with parallel lines two standard deviations of the misfit above and below. It is drawn only when the fit explains at least half of the movement (R² ≥ 0.5); otherwise the page says there is no clear channel.

**Trend.** Short: close above the 9 EMA above the 21 EMA is up, the reverse is down. Medium: the last two pivot highs and the last two pivot lows both rising is up, both falling is down. Long: close above a rising 200-day SMA is up, below a falling one is down. Anything else is sideways.

## How the owner judges and adjusts the drawings

- Hovering a level shows its touches, their dates and its score. "Show pivots" marks every pivot on the candles.
- A rules panel changes the sensitivity and the channel length, and the picture redraws.
- Any automatic level can be hidden, and the owner can add their own levels and VWAP anchors. These are stored per ticker.
- Each overlay has a short explanation and a Learn more view with its rule in plain words.

## AI opinion

A button sends the readout to Gemini: the distance of the price from each average and VWAP, the slope of the 200-day average, the EMA cross and its age, CCI, volume against its average, the levels with their touches, the trend lines, the channel and the three trend states. It never sends an image and never the raw candles. The answer is a stance (bullish, neutral or bearish), one summary sentence, and a line each on trend, momentum, volume, levels and what would change the reading, in the language of the interface. It describes the chart and does not advise buying or selling. It is stored per ticker, language and last bar, so asking twice on the same day costs nothing. It reuses `geminiClient` and `GEMINI_API_KEY` from the news screen.

The same readout is shown on the page as a table, so the owner can check the AI against the figures.

## Menu and routes

| Where | Route | Content |
| --- | --- | --- |
| Home, as today | `/`, `/stock/[ticker]` | News with the watchlist; the fundamentals page of a stock |
| Technical, the new link in the top bar | `/technical`, `/technical/[ticker]` | The watchlist with price, trend, distance from the 200-day SMA and CCI; the chart page |
| Search, Glossary, language | unchanged | A search made inside Technical opens the chart page |

The bar gets one more plain text link, beside Glossary, marked when it is the current screen. The Technical pages use the open-page design of the rest of the site.

A stock's two pages link to each other, so moving between Fundamentals and Technical keeps the same stock.

## Chart library

`lightweight-charts` 5.4 by TradingView (Apache-2.0, 188 KB): candles, several panes, line and histogram series, price lines and markers. Recharts, used for the fundamentals, has no candle chart. Its licence asks for a link to tradingview.com, which the chart's own small logo option provides.

## Approaches

| Approach | Trade-off |
| --- | --- |
| **Compute everything in the app from free candles** (chosen) | Free, traceable, adjustable; the rules are simple, not a trader's eye |
| Embed TradingView's free chart widget | Looks finished and has every indicator, but the app cannot read its figures, draw its own levels, or pass anything to the AI |
| A paid data plan with ready indicators | From about $50 a month, and still no support, resistance or trend lines |

## Not in this version

Alerts, drawing tools beyond levels and anchors, RSI and MACD, pre-market and after-hours bars, a weekly chart, a News / Fundamentals / Technical menu with separate list pages (the owner chose one more link instead), comparing two stocks, and backtesting the rules.
