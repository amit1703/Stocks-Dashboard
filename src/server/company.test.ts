import { CompanyNotFoundError, getCompanyPage } from './company';
import { searchCompanies } from './search';
import { addToWatchlist, listWatchlist, removeFromWatchlist } from './watchlist';

test('finds a company whatever the case of the ticker', async () => {
  expect((await getCompanyPage('nvda')).company.ticker).toBe('NVDA');
});

test('rejects an unknown ticker with CompanyNotFoundError', async () => {
  await expect(getCompanyPage('ZZZZ')).rejects.toBeInstanceOf(CompanyNotFoundError);
});

test('searches by ticker prefix and by part of the name', async () => {
  expect(await searchCompanies('nv')).toContainEqual({ ticker: 'NVDA', name: 'NVIDIA Corp' });
  expect((await searchCompanies('semicond')).map((r) => r.ticker)).toEqual(['TSM']);
  expect(await searchCompanies('  ')).toEqual([]);
});

test('watchlist starts with two companies, and adds and removes without duplicates', async () => {
  expect((await listWatchlist()).map((i) => i.ticker)).toEqual(['NVDA', 'NBIS']);
  await addToWatchlist('amd');
  await addToWatchlist('AMD');
  await removeFromWatchlist('nvda');
  const list = await listWatchlist();
  expect(list.map((i) => i.ticker)).toEqual(['NBIS', 'AMD']);
  expect(list[0]).toMatchObject({ name: 'Nebius Group N.V.', price: null });
  expect(list[0].revenueGrowthYoY).toBeGreaterThan(0);
});
