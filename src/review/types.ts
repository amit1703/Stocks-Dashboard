import type { Lang } from '@/src/i18n/lang';

/** The parts of a review: the groups of charts on the page of a stock, by the same names. */
export const REVIEW_SECTIONS = ['growth', 'profitability', 'cash', 'balance'] as const;
export type ReviewSection = typeof REVIEW_SECTIONS[number];

export interface Review {
  summary: string;
  sections: Partial<Record<ReviewSection, string>>;   // only what has figures, and passed the check
  watchFor: string | null;
  period: string;                                     // Period.label of the latest results: 'Q3 FY27'
  lang: Lang; model: string; createdAt: string;
}

/** The parts of the analysis of a company, from what it said about its latest results. In the order of the screen. */
export const REPORT_SECTIONS = ['outlook', 'business', 'management', 'concerns'] as const;
export type ReportSection = typeof REPORT_SECTIONS[number];

/** A figure that the company itself puts forward and that is not in its financial statements, such as ARR. */
export interface KeyFigure { name: string; value: string; before: string | null; meaning: string }

/** What the company said about its latest results, in its release and on the call with investors. */
export interface Report {
  whatHappened: string;
  sections: Partial<Record<ReportSection, string>>;
  keyFigures: KeyFigure[];
  release: { url: string; at: string };
  withCall: boolean;                                  // whether the transcript of the call was read too
  lang: Lang; model: string; createdAt: string;
}

/** The latest results next to what analysts expected, in dollars. */
export interface AgainstExpectations {
  revenue: { actual: number; expected: number } | null;
  eps: { actual: number; expected: number } | null;   // as analysts count it, often without one-time items
  next: { revenue: number | null; eps: number | null } | null;
}

/** What the card shows. reportProblem: why a report that was asked for is missing. */
export interface ReviewAnswer extends Review {
  report: Report | null;
  expectations: AgainstExpectations | null;
  reportProblem?: string;
}
