import { loadSamplePage } from '@/fixtures';
import type { CompanyPageData } from '@/src/contract/types';
import { fetchedAtOf, getCachedAnyAge } from '@/src/store/cache';
import type { Database } from '@/src/store/db';
import { assessStrength, type Strength } from '@/src/strength/strength';
import { TECH_COMPANIES } from '@/src/strength/techCompanies';
import type { CheckedCompany, StrongCompanies } from '@/src/strength/types';
import { DAY, HOUR } from './cached';
import { getCompanyPage } from './company';
import { isFixtureMode, liveDeps, UpstreamUnavailableError, type LiveDeps } from './live';

const MAX_AGE_MS = 3 * DAY;     // results come once a quarter, and opening a company refreshes it
const LOADED_AT_ONCE = 4;
const BACKGROUND_EVERY = HOUR;  // companies whose reports could not be loaded are not asked for again sooner

const isStrong = ({ obstacles }: Strength) => obstacles.length === 0;

const isRecent = (fetchedAt: string, { now }: LiveDeps) => now().getTime() - Date.parse(fetchedAt) <= MAX_AGE_MS;

/** The page stored by the last visit or check while it is recent, or else a new one. */
async function pageOf(ticker: string, deps: LiveDeps): Promise<CompanyPageData> {
  const stored = getCachedAnyAge<CompanyPageData>(deps.db, 'page', ticker);
  if (stored && isRecent(stored.fetchedAt, deps)) return stored.body;
  return getCompanyPage(ticker, deps, { resultsOnly: true });   // which falls back to stored figures by itself
}

function summarize(checked: CheckedCompany[], failed: string[]): StrongCompanies {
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

/**
 * The companies of the list whose stored reports pass every check, for screens that must not wait for the SEC.
 * unread: those without stored reports, about which nothing can be said yet.
 */
export function storedStrength({ db, now }: LiveDeps): { strong: Set<string>; unread: string[] } {
  const strong = new Set<string>();
  const unread: string[] = [];
  for (const { ticker } of TECH_COMPANIES) {
    const stored = getCachedAnyAge<CompanyPageData>(db, 'page', ticker);
    const strength = stored && assessStrength(stored.body, now());
    if (!stored) unread.push(ticker);
    else if (strength && isStrong(strength)) strong.add(ticker);
  }
  return { strong, unread };
}

interface Background { running: boolean; startedAt: number; }
const backgrounds = new WeakMap<Database, Background>();

/** Loads the reports that are missing or too old without being waited for. Says whether that is going on now. */
export function refreshStrongCompanies(deps: LiveDeps): boolean {
  const { db, now, hasSecContact } = deps;
  if (!hasSecContact) return false;
  const last = backgrounds.get(db);
  if (last?.running) return true;
  if (last && now().getTime() - last.startedAt < BACKGROUND_EVERY) return false;
  const isDue = TECH_COMPANIES.some(({ ticker }) => {
    const fetchedAt = fetchedAtOf(db, 'page', ticker);
    return !fetchedAt || !isRecent(fetchedAt, deps);
  });
  if (!isDue) return false;
  const background = { running: true, startedAt: now().getTime() };
  backgrounds.set(db, background);
  listStrongCompanies(deps)
    .catch((error) => console.warn('The reports of the strong companies could not be loaded:', error))
    .finally(() => { background.running = false; });
  return true;
}
