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
