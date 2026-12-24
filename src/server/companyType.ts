import type { CompanyType } from '@/src/contract/types';

/** The company type from the SEC industry code (SIC). Hyperscalers have no code of their own: they come from data/overrides.json. */
export function companyTypeFromSic(sic: string | undefined): CompanyType {
  const code = Number(sic);
  if (code === 3674) return 'semiconductor';
  if (code >= 7370 && code <= 7374) return 'software';
  return 'other';
}
