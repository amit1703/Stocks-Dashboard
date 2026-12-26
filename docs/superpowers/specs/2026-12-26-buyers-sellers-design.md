# Who is buying and selling: design and plan

December 26, 2026. A trial screen. The owner will take it down if it feels forced or teaches little.

## Why

The site shows what a company reports, what its chart says and what the followed investors think. It does not show
what people do with real money. This screen adds that from two public SEC records, at no AI cost:

- Form 4: the trades of a company's own officers, directors and holders of over 10%.
- Form 13F: the US stock holdings of a large fund at the end of each quarter.

## Goals, and what would make it fail

- The reader learns what a trade may mean and what it may not. The meaning comes first, the list of trades second.
- It is a failure if it is a long table of trades. Most insider sales are routine and say nothing, and the screen
  has to say so itself instead of leaving the reader to guess.
- No AI. Every sentence is built from rules and written phrases, in English and in Hebrew.
- Easy to remove: its own tab, its own folders, one line in the list of screens. Nothing is added to the home page,
  the stock page or the Investors screen in this trial.

Not in the trial: alerts, history older than six months for insiders, more than two quarters for funds, short
positions, funds outside the fixed list, a way to add a fund on the screen.

## Approaches

1. A separate tab with both parts. Chosen by the owner's lean and the coordinator: easy to judge, easy to remove.
2. A line on the stock page plus a part on the Investors screen. Less crowding of the bar, but it touches two
   finished screens and is harder to take away. Kept for later if the trial stays.
3. Insiders only. Smaller, but the funds are the half that is most readable, so both are built.

## The screen

Route `/buyers`, seventh in `useScreens` (after Investors). Name: "Buyers & sellers", Hebrew "מי קונה ומוכר", short
"קונים". Check the phone's bottom bar at 375 px with seven screens; if it does not fit, shorten the names before
anything else. The quiet design applies: small screen name, rows between thin lines, choices as plain words with
the chosen one bold, colour only for bought (up) and sold (down).

Two choices at the top: **Company insiders** (default) and **Big funds**.

### Company insiders

For the watchlist stocks only, over the last six months. Each stock gets one verdict sentence. Stocks are sorted into
two groups:

- **Stands out**: shown open, with up to three trades under the sentence (who, role, bought or sold, dollars, share
  of that person's own holding, date, link to the filing on sec.gov).
- **Routine or quiet**: one line per stock ("14 sales planned in advance, no purchases"), the trades folded away.

Verdict rules, first that applies:

| Case | Rule | What the sentence says |
|---|---|---|
| Several bought | code P by two or more different officers or directors within 30 days | Rare. Insiders buy for one reason: they think the price is low. |
| One bought | code P by an officer or director | Bought with their own money. Worth a look, one person is thin evidence. |
| Large unplanned sale | code S, `aff10b5One` not 1, and the person sold at least 20% of their holding (shares sold / (shares sold + shares owned after)) | Worth noticing, but people sell for many reasons: tax, a house, spreading risk. |
| Routine | only planned sales (`aff10b5One` = 1), small sales, or pay-related codes M, F, A, G | Planned in advance or part of pay. Says little. |
| Quiet | no Form 4 in the window | Nothing was reported. |
| No reports | the company has never filed Form 4 | Say plainly that there are none, not that nothing happened. |

A holder of over 10% who is not an officer or director is named as a large holder, not as a manager, and does not
count toward "several bought". Codes other than P and S never count as a purchase or a sale. Amounts of the same
person on the same day are added up into one line.

Under the list, four lines on how to read it, with a link to a page that explains more, in the style of the
technical "learn" pages.

### Big funds

A fixed list, kept in one file. Confirm each CIK by name on EDGAR before use; only Berkshire's (1067983) was checked:
Berkshire Hathaway, Pershing Square, Duquesne Family Office, Appaloosa, Baupost, Coatue, Altimeter, Tiger Global.

The first line always says the two dates: "Holdings on September 30, 2026, reported on November 16, 2026". Then:

1. **In your watchlist**: one row per watchlist stock that any fund holds or held last quarter, and what each fund
   did: new, added, reduced, sold all, unchanged. A stock no fund holds is left out, with a count at the end.
2. **Each fund**, folded except the first: its five largest holdings with the share of the reported portfolio, and
   its largest changes against the quarter before (new, sold all, shares up or down by 20% or more).

Under it, the limits in plain words: up to 45 days late, US-listed stocks only, no short positions, and options are
reported apart from shares.

## Data

All from the SEC with the existing `fetchSec` (rate limit and `SEC_CONTACT` already handled). Checked on December 26,
2026: both record types answered for Nvidia and Berkshire.

- Form 4: `data.sec.gov/submissions/CIK##########.json` lists the filings. Take form `4` (and `4/A`, which replaces
  the filing it amends when the same person and date match; if that is not simple, skip amendments) from the last six
  months, at most 60 per company. The raw XML is `www.sec.gov/Archives/edgar/data/<cik>/<accession without
  dashes>/<primaryDocument without its xsl… folder>`. Fields used: `rptOwnerName`, `isDirector`, `isOfficer`,
  `isTenPercentOwner`, `officerTitle`, `aff10b5One`, and per `nonDerivativeTransaction`: date, `transactionCode`,
  shares, price, acquired or disposed, `sharesOwnedFollowingTransaction`. The derivative table is ignored.
- Form 13F: the two latest `13F-HR` of each fund. The holdings file is the `.xml` in the filing folder that is not
  `primary_doc.xml` (found through the folder's `index.json`). `primary_doc.xml` gives `periodOfReport`. Per row:
  `nameOfIssuer`, `cusip`, `value` (dollars), `sshPrnamt`, `putCall`. Rows of one CUSIP are added up (Berkshire has
  several per company). Rows with `putCall` are left out of the comparison and of the totals.
- 13F has no tickers, only CUSIP and a shortened name. To link a holding to a watchlist stock, try in this order
  and keep the first that works well on the eight funds: (a) the SEC's fails-to-deliver files, which list CUSIP with
  symbol; (b) matching the shortened name against the SEC's company names after normalising the usual short forms
  (INC, CORP, FINL, HLDGS and so on). A holding that cannot be matched is shown by its name with no link. Report in
  the pull request how many of the watchlist stocks matched.
- Storage: the existing `cache` table. A parsed filing is kept by its accession number and never fetched again; the
  list of filings is fresh for 12 hours for Form 4 and one day for 13F.
- Loading: the client asks for each stock (`/api/buyers/insiders/[ticker]`) and each fund on its own, a few at a
  time, so rows fill in as they arrive, with the grey loading rows the site already has. A first open of 20 stocks
  is roughly 600 SEC requests, about a minute; later opens are immediate. Use `once` so that two requests do not
  start the same work.
- A foreign company may have no Form 4 at all, or only since 2026. That is the "No reports" case.

## Where the code goes

- `src/buyers/`: parsing of both forms, the verdict rules, the quarter comparison, the fund list. Pure functions.
- `src/server/buyers.ts`, `app/api/buyers/…`: fetching and caching.
- `src/ui/buyers/`, `app/buyers/page.tsx`, `app/buyers/learn/page.tsx`.
- `src/i18n/messages.ts`, `content/glossary.json` and `content/he/glossary.json` (insider, Form 4, planned sale
  (10b5-1), 13F), `src/explain/terms.ts`.
- XML: use what the repository already uses for RSS; add no new dependency unless that cannot read these files.

## Plan

Each step is test-first where there is behaviour, with fixtures cut from real filings (the Nvidia Form 4 and the
Berkshire 13F of this check).

1. Parse Form 4 XML into trades. Tests: a planned sale, a purchase, pay-related codes, two owners in one filing.
2. Verdict rules and same-day adding up. Tests: one per row of the table above, and the 10% holder.
3. Server and API for one stock, with caching by accession. Test with a fake fetch.
4. Parse 13F, add up by CUSIP, compare two quarters. Tests: new, sold all, up, down, unchanged, a put row left out.
5. CUSIP to ticker, as described under Data. Server and API for one fund, and the watchlist view across funds.
6. The screen: both parts, loading rows, failure with a retry, empty watchlist. Both languages, the Hebrew test.
7. The learn page and the four glossary terms. The screen in `useScreens`, with an icon.
8. Open under `npm run dev` with live SEC data, desktop and 375 px, both languages. Look at three stocks against
   the filings on sec.gov and at one fund against its filing. Screenshots to `/mnt/project-files/screenshots/buyers/`.
   Update `docs/STATUS.md`. Draft pull request.

## Changed while building

- One line for each person over the whole window, instead of one for each day: shorter, and it shows what the person did in all.
- Purchases of the employee stock plan and sales for tax are left out by their footnotes. Without that TSM would show dozens of monthly purchases as if they were decisions.
- An unplanned sale of $100M or more stands out whatever part of the holding it is. A purchase under $10,000 does not.
- A ninth fund, Situational Awareness, because it holds what the others do not (Nebius, CoreWeave). It mostly has options, so options are mentioned beside each holding.
- Pershing Square reports through its parent since June 2026, so the number of the parent (2026053) is used.
- 13F amendments are read. Holdings are matched by name, because the SEC's file with CUSIP and symbol is a large download every two weeks and the names were enough.

## Left to the builder

Exact wording, the icon, how many trades to cap per stock when folded open, and whether a `4/A` is handled or
skipped.
