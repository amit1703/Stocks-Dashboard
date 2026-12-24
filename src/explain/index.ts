import type { CardData, CompanyPageData, Period } from '@/src/contract/types';

export interface Explanation {
  what: string;
  thisPeriod: string | null;
  learnMore: { heading: string; body: string }[];
  typeNote: string | null;
}

// Placeholder: workstream E replaces the body. The signature is final.
/* eslint-disable @typescript-eslint/no-unused-vars */
export function getExplanation(
  card: CardData, periods: Period[], company: CompanyPageData['company'], view: 'quarterly' | 'annual',
): Explanation {
  return { what: '', thisPeriod: null, learnMore: [], typeNote: null };
}
