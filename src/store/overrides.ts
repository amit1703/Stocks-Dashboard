import overrides from '@/data/overrides.json';
import type { CompanyType } from '@/src/contract/types';
import type { RawFact } from '@/src/sources/types';

// The same shape as the metrics layer's split, declared here so that the two stay independent.
export interface Split { date: string; ratio: number; }
export interface CompanyOverride {
  companyType?: CompanyType;
  historyStart?: string;       // ISO date from which the company's history is meaningful
  historyNote?: string;
  notes?: string[];            // anything else a reader of the page has to know
  splits?: Split[];
}

const byTicker = new Map(Object.entries(overrides as Record<string, CompanyOverride>));

export function getOverride(ticker: string): CompanyOverride {
  return byTicker.get(ticker.trim().toUpperCase()) ?? {};
}

export function applyHistoryStart(facts: RawFact[], historyStart?: string): RawFact[] {
  return historyStart ? facts.filter((fact) => fact.end >= historyStart) : facts;
}
