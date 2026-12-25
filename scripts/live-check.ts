// Opens the page of each sample company through the live pipeline and prints one line about it.
// Run with `npm run live-check`. Needs network access and SEC_CONTACT in .env.local.
import { companyPageDataSchema } from '../src/contract/schema';
import type { CompanyPageData } from '../src/contract/types';
import type { RawFact } from '../src/sources/types';

const TICKERS = process.argv.length > 2 ? process.argv.slice(2) : ['NVDA', 'MSFT', 'AMD', 'SNOW', 'NBIS', 'TSM'];
const MAX_DIFFERENCE = 0.02;

function describe(page: CompanyPageData): string {
  const view = page.quarterly.periods.length > 0 ? page.quarterly : page.annual;
  const revenue = view.tiles.find((t) => t.id === 'revenue')?.value;
  const cards = (status: string) => view.cards.filter((c) => c.status === status).map((c) => c.id);
  return [
    `${page.company.ticker}: ${page.quarterly.periods.length} quarters, ${page.annual.periods.length} years`,
    `latest ${view.periods.at(-1)?.key ?? 'none'}`,
    `revenue ${revenue == null ? 'missing' : `${(revenue / 1e6).toLocaleString('en-US')}M ${page.company.currency}`}`,
    `price ${page.price?.value.toFixed(2) ?? 'none'}`,
    `next report ${page.nextReport ? `${page.nextReport.date}${page.nextReport.estimated ? ' (estimated)' : ''}` : 'unknown'}`,
    `ok ${cards('ok').length}`,
    ...['partial', 'notReported', 'unavailable'].map((s) => `${s} [${cards(s).join(' ')}]`),
    ...page.notices.map((n) => `${n.level}: ${n.text}`),
  ].join(' | ');
}

async function compareNebius(deps: { alphaVantage: { fetchFacts(c: { ticker: string; cik: string }): Promise<RawFact[]> } | null;
  manual: { fetchFacts(c: { ticker: string; cik: string }): Promise<RawFact[]> } }) {
  if (!deps.alphaVantage) return console.log('NBIS against Alpha Vantage: skipped: no key');
  const company = { ticker: 'NBIS', cik: '0001513845' };
  const revenue = async (facts: Promise<RawFact[]>) =>
    new Map((await facts).filter((f) => f.metric === 'revenue').map((f) => [f.end, f.value]));
  const [byHand, theirs] = [await revenue(deps.manual.fetchFacts(company)), await revenue(deps.alphaVantage.fetchFacts(company))];
  for (const [end, value] of byHand) {
    const other = theirs.get(end);
    const verdict = other === undefined ? 'missing at Alpha Vantage'
      : Math.abs(other / value - 1) > MAX_DIFFERENCE ? 'DIFFERENT' : 'same';
    console.log(`  NBIS ${end}: releases ${value / 1e6}M, Alpha Vantage ${other === undefined ? '-' : `${other / 1e6}M`}: ${verdict}`);
  }
}

async function main() {
  try {
    process.loadEnvFile('.env.local');
  } catch {
    console.log('No .env.local found.');
  }
  // After the settings are loaded, because these read them.
  const { getCompanyPage } = await import('../src/server/company');
  const { liveDeps } = await import('../src/server/live');
  const deps = liveDeps();
  if (!deps.reportCalendar) console.log('Calendar of the next reports: skipped: no Alpha Vantage key. Days are estimated.');

  for (const ticker of TICKERS) {
    try {
      const page = await getCompanyPage(ticker, deps);
      const result = companyPageDataSchema.safeParse(page);
      console.log(describe(page));
      if (!result.success) {
        console.error(`${ticker}: does not match the page contract`, result.error.issues);
        process.exitCode = 1;
      }
    } catch (error) {
      console.log(`${ticker}: could not be loaded: ${error instanceof Error ? error.message : error}`);
    }
  }
  if (process.argv.length <= 2) {
    await compareNebius(deps).catch((error) => console.log(`NBIS against Alpha Vantage: failed: ${error.message}`));
  }
}

void main();
