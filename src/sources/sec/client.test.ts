import NVDA from '@/fixtures/sec/NVDA.json';
import { fetchSecJson, SecRequestError } from './client';
import { createSecSource } from './index';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test('the source asks for the padded CIK and parses the answer', async () => {
  const fetchJson = vi.fn(async () => NVDA as unknown);
  const facts = await createSecSource(fetchJson).fetchFacts({ ticker: 'NVDA', cik: '1045810' });
  expect(fetchJson).toHaveBeenCalledWith('https://data.sec.gov/api/xbrl/companyfacts/CIK0001045810.json');
  expect(facts.some((f) => f.metric === 'revenue' && f.value === 115_844_000_000)).toBe(true);
});

test('a company without structured filings has no facts; other failures are errors', async () => {
  const failing = (status: number) => createSecSource(async (url) => { throw new SecRequestError(url, status); });
  expect(await failing(404).fetchFacts({ ticker: 'X', cik: '1' })).toEqual([]);
  await expect(failing(503).fetchFacts({ ticker: 'X', cik: '1' })).rejects.toThrow('503');
});

test('requests identify themselves with SEC_CONTACT', async () => {
  vi.stubEnv('SEC_CONTACT', 'dashboard test@example.com');
  const fetchMock = vi.fn(async () => Response.json({ ok: 1 }));
  vi.stubGlobal('fetch', fetchMock);
  expect(await fetchSecJson('https://data.sec.gov/x.json')).toEqual({ ok: 1 });
  expect(fetchMock).toHaveBeenCalledWith('https://data.sec.gov/x.json',
    expect.objectContaining({ headers: { 'User-Agent': 'dashboard test@example.com' } }));
});

test('an error answer rejects with its status', async () => {
  vi.stubGlobal('fetch', async () => new Response('no', { status: 403 }));
  await expect(fetchSecJson('https://data.sec.gov/x.json')).rejects.toMatchObject({ status: 403 });
});

test('requests stay under 10 per second', async () => {
  const times: number[] = [];
  vi.stubGlobal('fetch', async () => { times.push(performance.now()); return Response.json({}); });
  await Promise.all([1, 2, 3, 4].map((n) => fetchSecJson(`https://data.sec.gov/${n}.json`)));
  expect(times[3] - times[0]).toBeGreaterThan(300);
});
