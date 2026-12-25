import type { Strength } from './strength';

export interface CheckedCompany extends Strength { ticker: string; name: string; }

export interface StrongCompanies {
  strong: CheckedCompany[];    // the fastest growing first
  others: CheckedCompany[];    // checked, with what kept each one off the list
  failed: string[];            // tickers without figures
}
