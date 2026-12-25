import { loadSamplePage } from '@/fixtures';
import type { CompanyPageData } from '@/src/contract/types';
import { getCachedAnyAge } from '@/src/store/cache';
import { assessStrength } from '@/src/strength/strength';
import { TECH_COMPANIES } from '@/src/strength/techCompanies';
import type { CheckedCompany, StrongCompanies } from '@/src/strength/types';
import { getCompanyPage } from './company';
import { isFixtureMode, liveDeps, UpstreamUnavailableError, type LiveDeps } from './live';

const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;   // results come once a quarter, and opening a company refreshes it
const LOADED_AT_ONCE = 4;

/** The page stored by the last visit or check while it is recent, or else a new one. */
async function pageOf(ticker: string, deps: LiveDeps): Promise<CompanyPageData> {
  const stored = getCachedAnyAge<CompanyPageData>(deps.db, 'page', ticker);
  if (stored && deps.now().getTime() - Date.parse(stored.fetchedAt) <= MAX_AGE_MS) return stored.body;
  return getCompanyPage(ticker, deps, { resultsOnly: true });   // which falls back to stored figures by itself
}

function summarize(checked: CheckedCompany[], failed: string[]): StrongCompanies {
  const isStrong = ({ obstacles }: CheckedCompany) => obstacles.length === 0;
  return {
    strong: checked.filter(isStrong).sort((a, b) => b.growth! - a.growth!),
    others: checked.filter((company) => !isStrong(company)),
    failed,
  };
}

/** The companies of the list, sorted into those whose latest results pass every check and those that do not. */
export async function listStrongCompanies(given?: LiveDeps): Promise<StrongCompanies> {
  if (!given && isFixtureMode()) {
    return summarize(TECH_COMPANIES.flatMap(({ ticker, name }) => {
      const page = loadSamplePage(ticker);
      const strength = page && assessStrength(page, new Date(page.fetchedAt));
      return strength ? [{ ticker, name, ...strength }] : [];
    }), []);
  }

  const deps = given ?? liveDeps();
  const results = new Map<string, CheckedCompany>();
  let cause: unknown;
  const waiting = [...TECH_COMPANIES];
  await Promise.all(Array.from({ length: LOADED_AT_ONCE }, async () => {
    for (let company = waiting.shift(); company; company = waiting.shift()) {
      const { ticker, name } = company;
      try {
        const strength = assessStrength(await pageOf(ticker, deps), deps.now());
        if (strength) results.set(ticker, { ticker, name, ...strength });
      } catch (error) {
        cause = error;
        console.warn(`${ticker} was left out of the strong companies:`, error);
      }
    }
  }));
  if (results.size === 0) throw cause instanceof UpstreamUnavailableError ? cause : new UpstreamUnavailableError('upstream_unavailable', cause);
  // In the order of the list, and not in the order in which the answers came.
  return summarize(
    TECH_COMPANIES.flatMap(({ ticker }) => results.get(ticker) ?? []),
    TECH_COMPANIES.map(({ ticker }) => ticker).filter((ticker) => !results.has(ticker)),
  );
}
