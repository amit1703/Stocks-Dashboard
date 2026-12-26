// @vitest-environment node
import { putCached } from '@/src/store/cache';
import { openDb } from '@/src/store/db';
import { replaceTickers } from '@/src/store/tickers';
import { addTicker } from '@/src/store/watchlist';
import { getFund, getInsiders } from './buyers';
import { UpstreamUnavailableError, type LiveDeps } from './live';

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });

type Filing = [form: string, filed: string, period: string, accession: string, document: string];
const submissions = (list: Filing[]) => ({ filings: { recent: {
  form: list.map((f) => f[0]), filingDate: list.map((f) => f[1]), reportDate: list.map((f) => f[2]), accessionNumber: list.map((f) => f[3]), primaryDocument: list.map((f) => f[4]),
} } });
const sale = (issuer: string) => `<ownershipDocument><issuer><issuerCik>${issuer}</issuerCik></issuer><reportingOwner><reportingOwnerId><rptOwnerCik>7</rptOwnerCik><rptOwnerName>DOE JANE</rptOwnerName></reportingOwnerId><reportingOwnerRelationship><isDirector>1</isDirector></reportingOwnerRelationship></reportingOwner>
  <nonDerivativeTable><nonDerivativeTransaction><transactionDate><value>2026-12-01</value></transactionDate><transactionCoding><transactionCode>P</transactionCode></transactionCoding><transactionAmounts><transactionShares><value>1000</value></transactionShares><transactionPricePerShare><value>50</value></transactionPricePerShare></transactionAmounts></nonDerivativeTransaction></nonDerivativeTable></ownershipDocument>`;
const holdings = (...rows: [string, number, number][]) => `<informationTable>${rows.map(([name, shares, value]) => `<infoTable><nameOfIssuer>${name}</nameOfIssuer><cusip>${name}</cusip><value>${value}</value><shrsOrPrnAmt><sshPrnamt>${shares}</sshPrnamt><sshPrnamtType>SH</sshPrnamtType></shrsOrPrnAmt></infoTable>`).join('')}</informationTable>`;

function setup(list: Filing[], texts: Record<string, string>) {
  let time = Date.parse('2026-12-26T10:00:00Z');
  const db = openDb(':memory:');
  const now = () => new Date(time);
  replaceTickers(db, [{ ticker: 'NVDA', cik: '0001045810', name: 'NVIDIA CORP' }]);
  putCached(db, 'sec-tickers', 'all', 1, now());
  addTicker(db, 'NVDA');
  const fetchSecJson = vi.fn(async (url: string): Promise<unknown> => (url.endsWith('index.json')
    ? { directory: { item: [{ name: 'primary_doc.xml' }, { name: 'table.xml' }] } } : submissions(list)));
  const fetchSecText = vi.fn(async (url: string) => {
    const key = Object.keys(texts).find((part) => url.includes(part));
    if (!key) throw new Error(`${url} answered 404`);
    return texts[key];
  });
  const deps = { db, now, hasSecContact: true, fetchSecJson, fetchSecText } as unknown as LiveDeps;
  return { deps, fetchSecJson, fetchSecText, wait: (hours: number) => { time += hours * 3_600_000; } };
}

describe('insiders', () => {
  const list: Filing[] = [
    ['4', '2026-12-03', '', '0001-26-000003', 'xslF345X06/a.xml'], ['4', '2026-12-02', '', '0001-26-000002', 'xslF345X06/b.xml'],
    ['8-K', '2026-12-01', '', '0001-26-000009', 'c.htm'], ['4', '2026-01-01', '', '0001-26-000001', 'xslF345X06/old.xml'],
  ];

  test('reads the data of each report of six months once, and leaves out shares of other companies', async () => {
    const { deps, fetchSecText, fetchSecJson, wait } = setup(list, { '/000126000003/a.xml': sale('0001045810'), '/000126000002/b.xml': sale('999') });
    const stock = await getInsiders('nvda', deps);
    expect(stock).toMatchObject({ ticker: 'NVDA', name: 'NVIDIA', verdict: 'oneBought', dollars: 50_000, reports: 2, read: 2 });
    expect(stock!.trades[0].url).toBe('https://www.sec.gov/Archives/edgar/data/1045810/000126000003/0001-26-000003-index.htm');
    wait(13);
    await getInsiders('NVDA', deps);
    expect(fetchSecJson).toHaveBeenCalledTimes(2);
    expect(fetchSecText).toHaveBeenCalledTimes(2);
  });
  test('a report that fails is counted, and asked for again', async () => {
    const texts: Record<string, string> = { 'a.xml': sale('1045810') };
    const { deps } = setup(list, texts);
    expect(await getInsiders('NVDA', deps)).toMatchObject({ reports: 2, read: 1 });
    texts['b.xml'] = sale('1045810');
    expect(await getInsiders('NVDA', deps)).toMatchObject({ reports: 2, read: 2 });
  });
  test('nothing at all is an error, an unknown ticker is null, and no reports are said to be none', async () => {
    await expect(getInsiders('NVDA', setup(list, {}).deps)).rejects.toBeInstanceOf(UpstreamUnavailableError);
    expect(await getInsiders('ZZZZ', setup([], {}).deps)).toBeNull();
    expect(await getInsiders('NVDA', setup([], {}).deps)).toMatchObject({ verdict: 'none' });
    expect(await getInsiders('NVDA', setup([['4', '2026-01-01', '', '1-1-1', 'x.xml']], {}).deps)).toMatchObject({ verdict: 'quiet' });
  });
});

describe('funds', () => {
  test('compares the two last quarters, with what an amendment added to one', async () => {
    const { deps } = setup([
      ['13F-NT', '2027-02-14', '2026-12-31', '1-1-5', 'primary_doc.xml'],
      ['13F-HR', '2026-11-16', '2026-09-30', '1-1-4', 'primary_doc.xml'], ['13F-HR/A', '2026-11-16', '2026-06-30', '1-1-3', 'primary_doc.xml'],
      ['13F-HR', '2026-08-14', '2026-06-30', '1-1-2', 'primary_doc.xml'], ['13F-HR', '2026-05-15', '2026-03-31', '1-1-1', 'primary_doc.xml'],
    ], {
      '/114/table': holdings(['NVIDIA CORPORATION', 300, 3000], ['Coca Cola Co', 10, 1000]), '/112/table': holdings(['NVIDIA CORPORATION', 100, 1000]),
      '/113/table': holdings(['Coca Cola Co', 10, 1000]), '/113/primary_doc': '<amendmentType>NEW HOLDINGS</amendmentType>',
    });
    expect(await getFund('berkshire', deps)).toMatchObject({
      quarter: '2026-09-30', before: '2026-06-30', filed: '2026-11-16', count: 2, total: 4000, reportsElsewhereSince: '2026-12-31',
      watched: [{ name: 'NVIDIA', ticker: 'NVDA', move: 'added', change: 2, weight: 0.75 }], largest: [{ name: 'NVIDIA' }, { name: 'Coca Cola', move: 'same' }],
    });
  });
  test('an unknown fund is null, and one without reports is an error', async () => {
    expect(await getFund('nobody', setup([], {}).deps)).toBeNull();
    await expect(getFund('berkshire', setup([], {}).deps)).rejects.toBeInstanceOf(UpstreamUnavailableError);
  });
});
