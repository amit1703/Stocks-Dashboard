import sample from '@/fixtures/buyers.json';
import { folderUrl, listFilings, pageUrl, type Listed } from '@/src/buyers/filings';
import { addsHoldings, merge, parseHoldings, readFund, type Company } from '@/src/buyers/form13f';
import { parseForm4 } from '@/src/buyers/form4';
import { FUNDS } from '@/src/buyers/funds';
import type { FundPage, FundReport, InsiderFiling, InsiderStock, Position } from '@/src/buyers/types';
import { judge, WINDOW_DAYS } from '@/src/buyers/verdict';
import { companyName } from '@/src/companies/names';
import { getCachedAnyAge, putCached } from '@/src/store/cache';
import { findTicker } from '@/src/store/tickers';
import { cached, DAY, forEachLimited, HOUR, once } from './cached';
import { ensureTickers, isFixtureMode, liveDeps, unavailable, type LiveDeps } from './live';
import { listWatchlistTickers } from './watchlist';

const MOST_READ = 100;   // reports of one company, the latest first; a very large company can have twice as many in six months
const AT_ONCE = 4;       // requests to the SEC for one company

const submissionsUrl = (cik: string) => `https://data.sec.gov/submissions/CIK${cik.padStart(10, '0')}.json`;

/** The companies of the watchlist by the name that every screen uses. */
export function watchedCompanies(deps?: LiveDeps): Company[] {
  const tickers = listWatchlistTickers(deps);
  if (!deps && isFixtureMode()) return tickers.map((ticker) => ({ ticker, name: companyName(ticker, ticker) }));
  const { db } = deps ?? liveDeps();
  return tickers.map((ticker) => ({ ticker, name: companyName(ticker, findTicker(db, ticker)?.name ?? ticker) }));
}

/** A filing never changes, so what was read of it is kept for good. */
async function kept<T>({ db, now }: LiveDeps, source: string, accession: string, read: () => Promise<T>): Promise<T> {
  const stored = getCachedAnyAge<T>(db, source, accession);
  if (stored) return stored.body;
  const body = await read();
  putCached(db, source, accession, body, now());
  return body;
}

// ---- insiders ------------------------------------------------------------------------------------

interface InsiderList { reports: Listed[]; everFiled: boolean }

/** What the officers and directors of a company did with its shares in the last six months. Null for a ticker that the SEC does not have. */
export async function getInsiders(ticker: string, given?: LiveDeps): Promise<InsiderStock | null> {
  const symbol = ticker.trim().toUpperCase();
  if (!given && isFixtureMode()) return (sample.insiders as InsiderStock[]).find((stock) => stock.ticker === symbol) ?? null;
  const deps = given ?? liveDeps();
  await ensureTickers(deps);
  const row = findTicker(deps.db, symbol);
  if (!row) return null;
  return once(deps.db, `insiders ${symbol}`, async () => {
    const { body: { reports, everFiled } } = await cached<InsiderList>(deps, 'sec-insiders', row.cik, 12 * HOUR, async () => {
      const json = await deps.fetchSecJson(submissionsUrl(row.cik));
      const since = new Date(deps.now().getTime() - WINDOW_DAYS * DAY).toISOString().slice(0, 10);
      return {
        reports: listFilings(json, (form) => form === '4').filter(({ filed }) => filed >= since),
        everFiled: listFilings(json, (form) => ['3', '4', '5'].includes(form)).length > 0,
      };
    }).catch((error) => { throw unavailable(deps, error); });

    const latest = reports.slice(0, MOST_READ);
    const filings: (InsiderFiling & { url: string; filed: string })[] = [];
    let read = 0;
    let cause: unknown;
    await forEachLimited(latest, AT_ONCE, async (listed) => {
      try {
        const filing = await kept(deps, 'sec-form4', listed.accession, async () => parseForm4(await deps.fetchSecText(`${folderUrl(row.cik, listed)}/${listed.document}`)));
        read += 1;
        // The list also has what the company itself reports about shares of others.
        if (filing.issuerCik === String(Number(row.cik))) filings.push({ ...filing, url: pageUrl(row.cik, listed), filed: listed.filed });
      } catch (error) {
        cause = error;
        console.warn(`A report of an insider of ${symbol} was left out:`, error);
      }
    });
    if (latest.length > 0 && read === 0) throw unavailable(deps, cause);
    return { ticker: symbol, name: companyName(symbol, row.name), ...judge(filings, everFiled), reports: reports.length, read };
  });
}

// ---- funds ---------------------------------------------------------------------------------------

/** All that was filed for one quarter: the report, and what amendments replaced in it or added to it. filings: the oldest first. */
async function readQuarter(deps: LiveDeps, cik: string, filings: Listed[]): Promise<FundReport> {
  const parts: { listed: Listed; adds: boolean; content: Pick<FundReport, 'holdings' | 'options'> }[] = [];
  for (const listed of filings) {
    const part = await kept(deps, 'sec-13f', listed.accession, async () => {
      const folder = folderUrl(cik, listed);
      const index = await deps.fetchSecJson(`${folder}/index.json`) as { directory?: { item?: { name: string }[] } };
      // The table of holdings has a name of the fund's own choice.
      const table = index.directory?.item?.find(({ name }) => /\.xml$/i.test(name) && name.toLowerCase() !== 'primary_doc.xml');
      if (!table) throw new Error(`No holdings in ${folder}`);
      return {
        content: parseHoldings(await deps.fetchSecText(`${folder}/${encodeURIComponent(table.name)}`)),
        adds: listed.form !== '13F-HR' && addsHoldings(await deps.fetchSecText(`${folder}/primary_doc.xml`)),
      };
    });
    parts.push({ listed, ...part });
  }
  let content = parts[0].content;
  for (const { adds, content: next } of parts.slice(1)) {
    content = adds ? { holdings: merge(content.holdings, next.holdings), options: [...new Set([...content.options, ...next.options])] } : next;
  }
  const { listed } = parts[0];
  return { quarter: listed.period, filed: listed.filed, url: pageUrl(cik, listed), ...content };
}

/** The latest report of a fund against the one before. Null for a fund that is not in the list. */
export async function getFund(id: string, given?: LiveDeps): Promise<FundPage | null> {
  const fund = FUNDS.find((one) => one.id === id);
  if (!fund) return null;
  if (!given && isFixtureMode()) return (sample.funds as FundPage[]).find((page) => page.id === id) ?? null;
  const deps = given ?? liveDeps();
  await ensureTickers(deps);
  return once(deps.db, `fund ${id}`, async () => {
    try {
      const { body: filings } = await cached<Listed[]>(deps, 'sec-13f-list', fund.cik, DAY, async () =>
        listFilings(await deps.fetchSecJson(submissionsUrl(fund.cik)), (form) => form.startsWith('13F-')).slice(0, 12));
      const reports = filings.filter(({ form }) => form.startsWith('13F-HR'));
      const quarters = [...new Set(reports.filter(({ form }) => form === '13F-HR').map(({ period }) => period))].sort().reverse().slice(0, 2);
      if (quarters.length === 0) throw new Error(`${fund.name} has no reports`);
      const [now, before] = await Promise.all(quarters.map((quarter) => readQuarter(deps, fund.cik, reports.filter(({ period }) => period === quarter).reverse())));

      const listed = deps.db.prepare('SELECT ticker, name FROM tickers ORDER BY rowid').all() as Company[];
      const watched = listWatchlistTickers(deps).flatMap((ticker) => findTicker(deps.db, ticker) ?? []);
      const named = (position: Position): Position => ({ ...position, name: companyName(position.ticker ?? '', position.name) });
      const { count, total, largest, changes, watched: own } = readFund(now, before ?? null, watched, listed);
      const notice = filings.find(({ form, period }) => form.startsWith('13F-NT') && period > now.quarter);
      return {
        id, quarter: now.quarter, filed: now.filed, url: now.url, before: before?.quarter ?? null, count, total,
        largest: largest.map(named), changes: changes.map(named), watched: own.map(named),
        ...(notice && { reportsElsewhereSince: notice.period }),
      };
    } catch (error) {
      throw unavailable(deps, error);
    }
  });
}
