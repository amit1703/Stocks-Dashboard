import balance from '@/fixtures/alphavantage/BALANCE_SHEET.sample.json';
import cashFlow from '@/fixtures/alphavantage/CASH_FLOW.sample.json';
import income from '@/fixtures/alphavantage/INCOME_STATEMENT.sample.json';
import { createAlphaVantageSource, QuotaExceededError } from './index';

const noWait = async () => {};

const company = { ticker: 'NBIS', cik: '0001513845' };

test('requests the three statements and returns their facts', async () => {
  const fetchJson = vi.fn(async (url: string) =>
    url.includes('INCOME_STATEMENT') ? income : url.includes('BALANCE_SHEET') ? balance : cashFlow);
  const facts = await createAlphaVantageSource('KEY', fetchJson, noWait).fetchFacts(company);
  expect(fetchJson.mock.calls.map(([url]) => url)).toEqual(['INCOME_STATEMENT', 'BALANCE_SHEET', 'CASH_FLOW'].map(
    (fn) => `https://www.alphavantage.co/query?function=${fn}&symbol=NBIS&apikey=KEY`));
  expect(new Set(facts.map((f) => f.metric))).toContain('operatingCashFlow');
});

test.each(['Information', 'Note'])('a %s message means the quota is used up, and stops further calls', async (key) => {
  const fetchJson = vi.fn(async () => ({ [key]: 'You have reached the rate limit' }));
  await expect(createAlphaVantageSource('KEY', fetchJson).fetchFacts(company)).rejects.toBeInstanceOf(QuotaExceededError);
  expect(fetchJson).toHaveBeenCalledTimes(1);
});

test('without a key nothing is requested', async () => {
  const fetchJson = vi.fn();
  expect(await createAlphaVantageSource(undefined, fetchJson).fetchFacts(company)).toEqual([]);
  expect(await createAlphaVantageSource('', fetchJson).fetchFacts(company)).toEqual([]);
  expect(fetchJson).not.toHaveBeenCalled();
});

test('waits between requests, because the free plan allows about one per second', async () => {
  const events: string[] = [];
  const fetchJson = async () => { events.push('request'); return {}; };
  const wait = async (ms: number) => { events.push(ms > 1000 ? 'wait' : 'too short'); };
  await createAlphaVantageSource('KEY', fetchJson, wait).fetchFacts(company);
  expect(events).toEqual(['request', 'wait', 'request', 'wait', 'request']);
});

test.each(['Information', 'Error Message'])('the key is left out of an error made from a %s reply', async (field) => {
  const fetchJson = async () => ({ [field]: 'We have detected your API key as SECRETKEY and our limit is 25 a day' });
  const error = await createAlphaVantageSource('SECRETKEY', fetchJson, noWait).fetchFacts(company).catch((e) => e);
  expect(error).toBeInstanceOf(Error);
  expect(error.message).toContain('our limit is 25 a day');
  expect(error.message).not.toContain('SECRETKEY');
  expect(error instanceof QuotaExceededError).toBe(field === 'Information');
});
