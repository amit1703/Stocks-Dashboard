import type { StatementSource } from '../types';
import { fetchSecJson, SecRequestError } from './client';
import { parseCompanyFacts } from './parse';

export { fetchSecJson, SecRequestError } from './client';
export { parseCompanyFacts } from './parse';

export function createSecSource(fetchJson: (url: string) => Promise<unknown> = fetchSecJson): StatementSource {
  return {
    id: 'sec',
    async fetchFacts({ cik }) {
      try {
        return parseCompanyFacts(await fetchJson(
          `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik.padStart(10, '0')}.json`));
      } catch (error) {
        // The SEC answers 404 for a company that has never filed structured figures.
        if (error instanceof SecRequestError && error.status === 404) return [];
        throw error;
      }
    },
  };
}
