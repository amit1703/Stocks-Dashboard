import type { CompanyPageData } from '@/src/contract/types';
import type { Lang } from '@/src/i18n/lang';
import { REPORT_VERSION, writeReport, type ReportSources } from '@/src/review/report';
import type { AgainstExpectations, Report } from '@/src/review/types';
import { isSameQuarter, parseExpectations, parseTranscript, type Expectations } from '@/src/sources/alphavantage/results';
import { documentUrl, exhibitsIn, indexUrl, isResultsText, likelyReleases, textOf, type Release } from '@/src/sources/sec/release';
import { getCachedAnyAge, putCached } from '@/src/store/cache';
import { cached, DAY, HOUR, once, withPatience } from './cached';
import type { ReadingDeps } from './gemini';
import { alphaVantageCall, type LiveDeps } from './live';
import { loadCompanyRecord } from './reports';

const REPORT = 'company-report';
const EXPECTATIONS = 'expectations';
const TRANSCRIPT = 'transcript';
const RETRY = 6 * HOUR;
const PATIENCE = 6000;      // milliseconds that a page waits for the expectations; a slow answer is there the next time
const LATEST_RELEASE = 85;  // days after the end of a quarter; a release after that is about the next one

/** No release with results was found, or the SEC did not give it. */
export class NoReleaseError extends Error {}

/** first: the filing that was tried first. A newer one there means that there are new results. */
interface Stored { version: number; first: string; report: Report }

const releasesOf = async ({ company }: CompanyPageData, live: LiveDeps): Promise<Release[]> =>
  likelyReleases((await loadCompanyRecord(company, live)).releases ?? [], live.now());

async function readRelease(cik: string, releases: Release[], live: LiveDeps): Promise<{ release: Release; url: string; texts: string[] }> {
  for (const release of releases) {
    const names = exhibitsIn(await live.fetchSecText(indexUrl(cik, release))).slice(0, 2);
    const documents = names.length > 0 ? names : [release.document];
    const texts: string[] = [];
    for (const name of documents) texts.push(textOf(await live.fetchSecText(documentUrl(cik, release, name))));
    if (texts.some(isResultsText)) return { release, texts, url: documentUrl(cik, release, documents[0]) };
  }
  throw new NoReleaseError('No filing with quarterly results');
}

/** What was said on the call about this release, by its fiscal quarter. Null without a key, or when it is not there. */
async function readCall({ company, quarterly }: CompanyPageData, release: Release, live: LiveDeps): Promise<string | null> {
  const latest = quarterly.periods.at(-1);
  if (!live.askAlphaVantage || !latest?.fiscalQuarter) return null;
  const isNext = Date.parse(release.at) - Date.parse(latest.end) > LATEST_RELEASE * DAY;
  const index = latest.fiscalYear * 4 + latest.fiscalQuarter - 1 + (isNext ? 1 : 0);
  const quarter = (index % 4 + 1) as 1 | 2 | 3 | 4;
  const name = `${Math.floor(index / 4)}Q${quarter}`;
  try {
    // Kept, because the other language needs it too.
    return (await cached(live, TRANSCRIPT, `${company.ticker}/${name}`, 100 * DAY, async () => {
      const transcript = parseTranscript(await alphaVantageCall(live, 'EARNINGS_CALL_TRANSCRIPT', { symbol: company.ticker, quarter: name }), quarter);
      if (!transcript) throw new Error('No transcript of this quarter');
      return transcript;
    })).body;
  } catch (error) {
    console.warn(`No call of ${company.ticker} in ${name}:`, error);
    return null;
  }
}

function storedFor(ticker: string, lang: Lang, releases: Release[], { db }: LiveDeps): Report | null {
  const stored = getCachedAnyAge<Stored>(db, REPORT, `${ticker}/${lang}`)?.body;
  return stored && stored.version === REPORT_VERSION && stored.first === releases[0]?.accession ? stored.report : null;
}

/** The report on the latest results, when it was already written. Asks the model for nothing. */
export async function readReport(page: CompanyPageData, lang: Lang, live: LiveDeps): Promise<Report | null> {
  return storedFor(page.company.ticker, lang, await releasesOf(page, live), live);
}

/** The stored report on the latest results, or a new one. Throws NoReleaseError, GeminiError, or what the SEC answered. */
export async function getReport(page: CompanyPageData, lang: Lang, { live, generate, model }: ReadingDeps): Promise<Report | null> {
  const { ticker, cik } = page.company;
  const releases = await releasesOf(page, live);
  const stored = storedFor(ticker, lang, releases, live);
  if (stored || !generate) return stored;
  if (releases.length === 0) throw new NoReleaseError('No recent results');
  return once(live.db, `${REPORT}/${ticker}/${lang}`, async () => {
    const { release, url, texts: [first, second] } = await readRelease(cik, releases, live);
    const call = await readCall(page, release, live);
    const sources: ReportSources = { release: first, ...(second && { attachment: second }), ...(call && { call }) };
    const report: Report = {
      ...await writeReport(generate, sources, lang), release: { url, at: release.at }, withCall: call !== null,
      lang, model, createdAt: live.now().toISOString(),
    };
    putCached(live.db, REPORT, `${ticker}/${lang}`, { version: REPORT_VERSION, first: releases[0].accession, report } satisfies Stored, live.now());
    return report;
  });
}

/** Two requests to Alpha Vantage for each report. When it does not have the results yet, it is asked again six hours later. */
async function fetchExpectations(ticker: string, releasedAt: string, live: LiveDeps): Promise<void> {
  const failed = getCachedAnyAge(live.db, `${EXPECTATIONS}-failed`, ticker);
  if (failed && live.now().getTime() - Date.parse(failed.fetchedAt) <= RETRY) return;
  try {
    const earnings = await alphaVantageCall(live, 'EARNINGS', { symbol: ticker });
    const estimates = await alphaVantageCall(live, 'EARNINGS_ESTIMATES', { symbol: ticker });
    const expectations = parseExpectations(earnings, estimates, releasedAt.slice(0, 10));
    if (!expectations) throw new Error('It does not have these results yet');
    putCached(live.db, EXPECTATIONS, ticker, { releasedAt, expectations }, live.now());
  } catch (error) {
    putCached(live.db, `${EXPECTATIONS}-failed`, ticker, true, live.now());
    console.warn(`No expectations for ${ticker}:`, error);
  }
}

/** The results of a release next to what analysts expected. Null without an Alpha Vantage key, or when it has no such figures. */
export async function againstExpectations({ company, quarterly }: CompanyPageData, report: Report, live: LiveDeps): Promise<AgainstExpectations | null> {
  if (company.currency !== 'USD') return null;
  const read = () => {
    const stored = getCachedAnyAge<{ releasedAt: string; expectations: Expectations }>(live.db, EXPECTATIONS, company.ticker)?.body;
    return stored?.releasedAt === report.release.at ? stored.expectations : null;
  };
  if (!read() && live.askAlphaVantage) {
    await withPatience(once(live.db, `${EXPECTATIONS}/${company.ticker}`, () => fetchExpectations(company.ticker, report.release.at, live)), PATIENCE);
  }
  const found = read();
  if (!found) return null;
  const latest = quarterly.periods.at(-1);
  const actual = latest && isSameQuarter(latest.end, found.quarterEnd)
    ? quarterly.tiles.find(({ metric, period }) => metric === 'revenue' && period === latest.key)?.value ?? null : null;
  return {
    revenue: actual !== null && found.revenueExpected !== null ? { actual, expected: found.revenueExpected } : null,
    eps: found.eps,
    next: found.next && { revenue: found.next.revenue, eps: found.next.eps },
  };
}
