import { createHash } from 'node:crypto';
import { sampleReport, sampleReview } from '@/fixtures/review';
import type { CompanyPageData } from '@/src/contract/types';
import type { Lang } from '@/src/i18n/lang';
import { REVIEW_VERSION, reviewedPeriod, reviewInput, writeReview, type ReviewInput } from '@/src/review/review';
import { GeminiError } from '@/src/news/gemini';
import type { Review, ReviewAnswer } from '@/src/review/types';
import { getCachedAnyAge, putCached } from '@/src/store/cache';
import { once } from './cached';
import { CompanyNotFoundError, getCompanyPage } from './company';
import { NoGeminiKeyError, readingDeps, type ReadingDeps } from './gemini';
import { isFixtureMode } from './live';
import { againstExpectations, getReport, readReport } from './report';

const SOURCE = 'review';

interface Stored { figures: string; review: Review }
interface Asked { page: CompanyPageData; input: ReviewInput; key: string; figures: string }

/** The figures decide whether a stored review still holds: new results, or a corrected figure, change them. */
async function ask(ticker: string, lang: Lang, { live }: ReadingDeps): Promise<Asked> {
  const page = await getCompanyPage(ticker, live);
  const input = reviewInput(page, lang, live.now());
  if (!input) throw new CompanyNotFoundError(ticker);
  return {
    page, input, key: `${page.company.ticker}/${lang}`,
    figures: createHash('sha256').update(JSON.stringify([REVIEW_VERSION, input])).digest('hex'),
  };
}

function storedFor({ key, figures }: Asked, { live }: ReadingDeps): Review | null {
  const stored = getCachedAnyAge<Stored>(live.db, SOURCE, key)?.body;
  return stored?.figures === figures ? stored.review : null;
}

/** The review of the latest results, when one was already written, with the report on what the company said. Asks the model for nothing. */
export async function readReview(ticker: string, lang: Lang, given?: ReadingDeps): Promise<ReviewAnswer | null> {
  if (!given && isFixtureMode()) return null;
  const deps = given ?? readingDeps();
  const asked = await ask(ticker, lang, deps);
  const review = storedFor(asked, deps);
  if (!review) return null;
  const report = await readReport(asked.page, lang, deps.live);
  return { ...review, report, expectations: report && await againstExpectations(asked.page, report, deps.live) };
}

async function writeOrRead(asked: Asked, lang: Lang, deps: ReadingDeps): Promise<Review> {
  const { live, generate, model } = deps;
  return once(live.db, `${SOURCE}/${asked.key}/${asked.figures}`, async () => {
    const stored = storedFor(asked, deps);
    if (stored) return stored;
    if (!generate) throw new NoGeminiKeyError();
    const texts = await writeReview(generate, asked.input, lang);
    const review: Review = { ...texts, period: reviewedPeriod(asked.page), lang, model, createdAt: live.now().toISOString() };
    putCached(live.db, SOURCE, asked.key, { figures: asked.figures, review } satisfies Stored, live.now());
    return review;
  });
}

const NO_REPORT = "The company's own report on these results could not be read.";

/**
 * The stored review of the latest results, or a new one from the model, and the same for the report on what the company
 * said. The figures can be summarized without the report, so its failure is only a note.
 */
export async function getReview(ticker: string, lang: Lang, given?: ReadingDeps): Promise<ReviewAnswer> {
  if (!given && isFixtureMode()) return { ...sampleReview(reviewedPeriod(await getCompanyPage(ticker)), lang), ...sampleReport(lang) };
  const deps = given ?? readingDeps();
  const asked = await ask(ticker, lang, deps);
  const [review, report] = await Promise.allSettled([writeOrRead(asked, lang, deps), getReport(asked.page, lang, deps)]);
  if (review.status === 'rejected') throw review.reason;
  if (report.status === 'rejected') {
    const { reason } = report;
    if (!(reason instanceof GeminiError)) console.warn(`No report on ${ticker}:`, reason);
    return { ...review.value, report: null, expectations: null, reportProblem: reason instanceof GeminiError ? reason.message : NO_REPORT };
  }
  return { ...review.value, report: report.value, expectations: report.value && await againstExpectations(asked.page, report.value, deps.live) };
}
