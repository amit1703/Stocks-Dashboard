import { interestingChartsSchema, markSchema, opinionSchema, technicalPageDataSchema } from '@/src/technical/schema';
import { UpstreamUnavailableError } from '@/src/server/live';
import { GeminiError } from '@/src/news/gemini';
import { NoGeminiKeyError } from '@/src/server/gemini';
import { getOpinion, getTechnicalPage, listEarnings } from '@/src/server/technical';
import { listInterestingCharts } from '@/src/server/interesting';
import { GET as getPage } from './[ticker]/route';
import { DELETE as removeMark, GET as getMarks, POST as addMark } from './[ticker]/marks/route';
import { POST as postOpinion } from './[ticker]/opinion/route';
import { GET as getEarnings } from './[ticker]/earnings/route';
import { GET as getInteresting } from './interesting/route';

vi.mock('@/src/server/technical', async (original) => {
  const actual = await original<typeof import('@/src/server/technical')>();
  return { ...actual, getTechnicalPage: vi.fn(actual.getTechnicalPage), getOpinion: vi.fn(actual.getOpinion),
    listEarnings: vi.fn(actual.listEarnings) };
});
vi.mock('@/src/server/interesting', async (original) => {
  const actual = await original<typeof import('@/src/server/interesting')>();
  return { ...actual, listInterestingCharts: vi.fn(actual.listInterestingCharts) };
});

const request = (path: string, method = 'GET', body?: string) =>
  new Request(`http://localhost/api/technical/${path}`, { method, body });
const context = (ticker: string) => ({ params: Promise.resolve({ ticker }) });
const page = (ticker: string, query = '') => getPage(request(`${ticker}${query}`), context(ticker));

test('GET /api/technical/NVDA answers a valid daily page', async () => {
  const response = await page('nvda');
  expect(response.status).toBe(200);
  expect(technicalPageDataSchema.parse(await response.json())).toMatchObject({
    ticker: 'NVDA', timeframe: '1d', settings: { pivotStrength: 5, channelBars: 120 },
  });
});

test.each([['4h', '4h'], ['1h', '1h'], ['bogus', '1d'], ['5m', '1d']])('?tf=%s answers the %s page', async (asked, timeframe) => {
  expect((await (await page('NVDA', `?tf=${asked}`)).json()).timeframe).toBe(timeframe);
});

test('strength and channel are taken from the address, and anything not offered is the default', async () => {
  const settings = async (query: string) => (await (await page('NVDA', query)).json()).settings;
  expect(await settings('?strength=8&channel=60')).toEqual({ pivotStrength: 8, channelBars: 60 });
  expect(await settings('?strength=4&channel=abc')).toEqual({ pivotStrength: 5, channelBars: 120 });
});

test('an unknown ticker is a 404, and an unreachable source a 503', async () => {
  const missing = await page('zzzz');
  expect(missing.status).toBe(404);
  expect(await missing.json()).toEqual({ error: 'not_found' });
  vi.mocked(getTechnicalPage).mockRejectedValueOnce(new UpstreamUnavailableError('upstream_unavailable', null));
  expect((await page('NVDA')).status).toBe(503);
});

test('GET earnings answers the times of the reports, and a 503 when the SEC does not answer', async () => {
  const times = await (await getEarnings(request('NVDA/earnings'), context('NVDA'))).json();
  expect(times.length).toBeGreaterThan(3);
  expect(times.every(Number.isInteger)).toBe(true);
  vi.mocked(listEarnings).mockRejectedValueOnce(new UpstreamUnavailableError('upstream_unavailable', null));
  expect((await getEarnings(request('NVDA/earnings'), context('NVDA'))).status).toBe(503);
});

test('marks are added once, listed for their ticker and removed', async () => {
  const add = (body: string) => addMark(request('nvda/marks', 'POST', body), context('nvda'));
  const list = async (ticker: string) => (await getMarks(request(`${ticker}/marks`), context(ticker))).json();
  const remove = (ticker: string, query: string) => removeMark(request(`${ticker}/marks${query}`, 'DELETE'), context(ticker));

  const mark = markSchema.parse(await (await add('{"kind":"level","value":180.5}')).json());
  expect(mark).toMatchObject({ ticker: 'NVDA', kind: 'level', value: 180.5 });
  expect(await (await add('{"kind":"level","value":180.5}')).json()).toEqual(mark);
  expect(await list('NVDA')).toEqual([mark]);
  expect(await list('AMD')).toEqual([]);

  await remove('AMD', `?id=${mark.id}`);
  expect(await list('NVDA')).toEqual([mark]);
  expect((await remove('NVDA', `?id=${mark.id}`)).status).toBe(204);
  expect(await list('NVDA')).toEqual([]);

  for (const body of ['not json', '{}', '{"kind":"note","value":1}', '{"kind":"level","value":"1"}']) {
    expect((await add(body)).status).toBe(400);
  }
  for (const query of ['', '?id=', '?id=x']) expect((await remove('NVDA', query)).status).toBe(400);
});

test('POST opinion answers in the asked language', async () => {
  const ask = (ticker: string, body: string) => postOpinion(request(`${ticker}/opinion`, 'POST', body), context(ticker));
  expect(opinionSchema.parse(await (await ask('NVDA', '{"lang":"he"}')).json()).lang).toBe('he');
  expect((await (await ask('NVDA', 'not json')).json()).lang).toBe('en');
  expect((await ask('ZZZZ', '{}')).status).toBe(404);
});

test('POST opinion says when the key is missing, and why Gemini failed', async () => {
  const ask = () => postOpinion(request('NVDA/opinion', 'POST', '{"lang":"en"}'), context('NVDA'));
  vi.mocked(getOpinion).mockRejectedValueOnce(new NoGeminiKeyError());
  const noKey = await ask();
  expect([noKey.status, await noKey.json()]).toEqual([503, { error: 'no_gemini_key' }]);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(getOpinion).mockRejectedValueOnce(new GeminiError('Gemini could not be reached.'));
  const failed = await ask();
  expect([failed.status, await failed.json()]).toEqual([502, { error: 'gemini_failed', message: 'Gemini could not be reached.' }]);
});

test('GET /api/technical/interesting answers valid stocks, found with the sensitivity of the chart page', async () => {
  const { stocks } = interestingChartsSchema.parse(await (await getInteresting(request('interesting?strength=8'))).json());
  expect(stocks.length).toBeGreaterThan(0);
  expect(listInterestingCharts).toHaveBeenLastCalledWith({ pivotStrength: 8, channelBars: 120 }, undefined, { storedOnly: false });
  await getInteresting(request('interesting?stored=1'));
  expect(listInterestingCharts).toHaveBeenLastCalledWith(expect.anything(), undefined, { storedOnly: true });
});
