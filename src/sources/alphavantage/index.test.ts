import balance from '@/fixtures/alphavantage/BALANCE_SHEET.sample.json';
import cashFlow from '@/fixtures/alphavantage/CASH_FLOW.sample.json';
import income from '@/fixtures/alphavantage/INCOME_STATEMENT.sample.json';
import { createAlphaVantageSource, QuotaExceededError } from './index';

const company = { ticker: 'NBIS', cik: '0001513845' };

test('requests the three statements and returns their facts', async () => {
  const fetchJson = vi.fn(async (url: string) =>
    url.includes('INCOME_STATEMENT') ? income : url.includes('BALANCE_SHEET') ? balance : cashFlow);
  const facts = await createAlphaVantageSource('KEY', fetchJson).fetchFacts(company);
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
