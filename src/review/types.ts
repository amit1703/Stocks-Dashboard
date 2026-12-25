import type { Lang } from '@/src/i18n/lang';

/** The parts of a review: the groups of charts on the page of a stock, by the same names. */
export const REVIEW_SECTIONS = ['growth', 'profitability', 'cash', 'balance'] as const;
export type ReviewSection = typeof REVIEW_SECTIONS[number];

/** How the results look as a whole. About the business, and not about the stock. */
export const RESULTS_STATES = ['strong', 'mixed', 'weak'] as const;
export type ResultsState = typeof RESULTS_STATES[number];

export interface Review {
  state: ResultsState | null;                         // null when the model gave no usable one
  summary: string;
  sections: Partial<Record<ReviewSection, string>>;   // only what has figures, and passed the check
  watchFor: string | null;
  period: string;                                     // Period.label of the latest results: 'Q3 FY27'
  lang: Lang; model: string; createdAt: string;
}
