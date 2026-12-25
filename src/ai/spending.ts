/** What the AI is used for. The videos include the general picture of the Investors screen and its Hebrew. */
export const AI_PARTS = ['videos', 'summary', 'headlines', 'review', 'opinion'] as const;
export type AiPart = (typeof AI_PARTS)[number];

/** Google asks for dollars. A fixed rate, near that of December 2026, is enough for an estimate. */
export const SHEKELS_PER_DOLLAR = 3.3;
export const DEFAULT_LIMIT = 25; // shekels a month
export const HIGHEST_LIMIT = 10_000;

/** Shown to the reader wherever something is missing because of it, so it has a translation in src/i18n/notes.ts. */
export const LIMIT_REACHED = 'The monthly spending limit for the AI was reached.';

/** What the AI cost this month, by the numbers of its answers. All amounts are in shekels. */
export interface SpendingPage {
  spent: number;
  limit: number;
  reached: boolean;                              // nothing more is sent, also when a little is left that is not enough for the next request
  parts: { part: AiPart; spent: number }[];      // those that cost something, the largest first
  since: string | null;                          // when the counting started, if that was during this month
  unpriced?: string;                             // the model, when its price is not known
}
