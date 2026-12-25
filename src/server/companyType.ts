import type { CompanyType } from '@/src/contract/types';
import type { RawFact } from '@/src/sources/types';

/** The company type from the SEC industry code (SIC). Hyperscalers have no code of their own: they come from data/overrides.json. */
export function companyTypeFromSic(sic: string | undefined): CompanyType {
  const code = Number(sic);
  if (code === 3674) return 'semiconductor';
  if (code >= 7370 && code <= 7374) return 'software';
  return 'other';
}

const YEAR_MS = 366 * 24 * 60 * 60 * 1000;

/**
 * Banks, brokers and lenders, by their SEC industry code. The code alone also covers companies with an ordinary income
 * statement, such as Coinbase, BlackRock and Affirm. Those report an operating profit, and the others do not.
 */
export function isFinancialCompany(sic: string | undefined, facts: RawFact[]): boolean {
  const code = Number(sic);
  if (!(code >= 6000 && code < 6300)) return false;
  const latest = (metric: RawFact['metric']) => Math.max(...facts.filter((f) => f.metric === metric).map((f) => Date.parse(f.end)));
  return !(latest('operatingIncome') >= latest('netIncome') - YEAR_MS); // SoFi reported one until it became a bank
}
