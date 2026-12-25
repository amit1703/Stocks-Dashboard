import { GET as readReview, POST as writeReview } from './company/[ticker]/review/route';
import { getCompanyPage } from '@/src/server/company';
import { UpstreamUnavailableError } from '@/src/server/live';
import { prepareHebrew } from '@/src/server/newsAi';
import { searchCompanies } from '@/src/server/search';
import { companyPageDataSchema } from '@/src/contract/schema';
import { GET as getCompany } from './company/[ticker]/route';
import { GET as getMarket } from './market/route';
import { GET as getNewsAi, POST as postNewsAi } from './news/ai/route';
import { GET as getNews, POST as postNews } from './news/route';
import { GET as search } from './search/route';
import { DELETE as remove, GET as list, POST as add, PUT as order } from './watchlist/route';
import { GET as listTickers } from './watchlist/tickers/route';

vi.mock('@/src/server/company', async (original) => {
  const actual = await original<typeof import('@/src/server/company')>();
  return { ...actual, getCompanyPage: vi.fn(actual.getCompanyPage) };
});
vi.mock('@/src/server/newsAi', async (original) => {
  const actual = await original<typeof import('@/src/server/newsAi')>();
  return { ...actual, prepareHebrew: vi.fn(actual.prepareHebrew) };
});
vi.mock('@/src/server/search', async (original) => {
  const actual = await original<typeof import('@/src/server/search')>();
  return { ...actual, searchCompanies: vi.fn(actual.searchCompanies) };
});

const url = (path: string) => `http://localhost${path}`;
const company = (ticker: string) =>
  getCompany(new Request(url(`/api/company/${ticker}`)), { params: Promise.resolve({ ticker }) });
const post = (body: string) => add(new Request(url('/api/watchlist'), { method: 'POST', body }));
const tickers = async () => (await (await list(new Request(url('/api/watchlist')))).json()).map((i: { ticker: string }) => i.ticker);

test('GET /api/company returns the page, or 404 for an unknown ticker', async () => {
  const found = await company('nbis');
  expect(found.status).toBe(200);
  expect(companyPageDataSchema.parse(await found.json()).company.ticker).toBe('NBIS');
  const missing = await company('zzzz');
  expect(missing.status).toBe(404);
  expect(await missing.json()).toEqual({ error: 'not_found' });
});

test('GET /api/search returns matches', async () => {
  const response = await search(new Request(url('/api/search?q=nv')));
  expect(await response.json()).toEqual([{ ticker: 'NVDA', name: 'NVIDIA' }]);
  const hebrew = await search(new Request(url(`/api/search?q=${encodeURIComponent('אנבידיה')}`)));
  expect(await hebrew.json()).toEqual([{ ticker: 'NVDA', name: 'NVIDIA' }]);
});

test('POST and DELETE /api/watchlist change the list', async () => {
  expect((await post('{"ticker":"amd"}')).status).toBe(204);
  expect(await tickers()).toContain('AMD');
  const removed = await remove(new Request(url('/api/watchlist?ticker=amd'), { method: 'DELETE' }));
  expect(removed.status).toBe(204);
  expect(await tickers()).not.toContain('AMD');
});

test('PUT /api/watchlist changes the order', async () => {
  const put = (body: string) => order(new Request(url('/api/watchlist'), { method: 'PUT', body }));
  const before = await tickers();
  expect((await put(JSON.stringify({ tickers: [...before].reverse() }))).status).toBe(204);
  expect(await tickers()).toEqual([...before].reverse());
  expect((await put('{"tickers":"NVDA"}')).status).toBe(400);
  expect((await put(JSON.stringify({ tickers: before }))).status).toBe(204);
});

test('GET /api/watchlist?refresh=1 and /api/market return prices', async () => {
  const items = await (await list(new Request(url('/api/watchlist?refresh=1')))).json();
  expect(items[0]).toMatchObject({ ticker: 'NVDA', price: { value: expect.closeTo(212.4) }, nextReport: { estimated: true } });
  expect((await (await getMarket()).json()).map((index: { id: string }) => index.id)).toEqual(['sp500', 'nasdaq']);
});

test('GET /api/watchlist/tickers gives only the tickers', async () => {
  await post('{"ticker":"tsm"}');
  expect(await (await listTickers()).json()).toContain('TSM');
  await remove(new Request(url('/api/watchlist?ticker=TSM'), { method: 'DELETE' }));
  expect(await (await listTickers()).json()).not.toContain('TSM');
});

test('POST /api/watchlist without a ticker is a 400', async () => {
  expect((await post('{}')).status).toBe(400);
  expect((await post('not json')).status).toBe(400);
});

test('an unreachable SEC is a 503 that says why', async () => {
  vi.mocked(getCompanyPage).mockRejectedValueOnce(new UpstreamUnavailableError('upstream_unavailable', null));
  const page = await company('nvda');
  expect(page.status).toBe(503);
  expect(await page.json()).toEqual({ error: 'upstream_unavailable' });
  vi.mocked(searchCompanies).mockRejectedValueOnce(new UpstreamUnavailableError('sec_contact_missing', null));
  const found = await search(new Request(url('/api/search?q=nv')));
  expect(found.status).toBe(503);
  expect(await found.json()).toEqual({ error: 'sec_contact_missing' });
});

test('GET and POST /api/news return the feed', async () => {
  const stored = await (await getNews()).json();
  expect(stored.stories.length).toBeGreaterThan(0);
  const updated = await postNews(new Request(url('/api/news'), { method: 'POST' }));
  expect((await updated.json()).stories).toEqual(stored.stories);
});

test('POST /api/news translates new headlines, but not when the home page asks', async () => {
  const send = (body: string) => postNews(new Request(url('/api/news'), { method: 'POST', body }));
  vi.mocked(prepareHebrew).mockClear();
  await send('{"force":false,"translate":false}');
  expect(prepareHebrew).not.toHaveBeenCalled();
  await send('{"force":false}');
  expect(prepareHebrew).toHaveBeenCalledTimes(1);
});

test('GET and POST /api/news/ai answer in the asked language', async () => {
  const hebrew = new Request(url('/api/news/ai?lang=he'));
  expect(Object.keys((await (await getNewsAi(hebrew)).json()).translations)).not.toHaveLength(0);
  expect((await (await postNewsAi(new Request(url('/api/news/ai'), { method: 'POST' }))).json()).translations).toEqual({});
});

test('the AI summary of the reports: nothing stored in the samples, one on request, and 404 for an unknown ticker', async () => {
  const context = (ticker: string) => ({ params: Promise.resolve({ ticker }) });
  const url = 'http://localhost/api/company/NVDA/review';
  expect(await (await readReview(new Request(`${url}?lang=he`), context('NVDA'))).json()).toBeNull();
  const ask = (ticker: string) => writeReview(new Request(url, { method: 'POST', body: '{"lang":"he"}' }), context(ticker));
  expect(await (await ask('NVDA')).json()).toMatchObject({ lang: 'he', period: 'Q3 FY27' });
  expect((await ask('ZZZZ')).status).toBe(404);
});
