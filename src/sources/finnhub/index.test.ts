import quote from '@/fixtures/finnhub/quote.sample.json';
import { createFinnhubPriceSource } from './index';

test('returns the current price with its time', async () => {
  const fetchJson = vi.fn(async () => quote);
  expect(await createFinnhubPriceSource('KEY', fetchJson).fetchQuote('NVDA'))
    .toEqual({ value: 187.5, currency: 'USD', asOf: '2026-12-23T04:26:40.000Z', source: 'finnhub' });
  expect(fetchJson).toHaveBeenCalledWith('https://finnhub.io/api/v1/quote?symbol=NVDA&token=KEY');
});

test('a zero price means the symbol is unknown', async () => {
  expect(await createFinnhubPriceSource('KEY', async () => ({ c: 0, t: 0 })).fetchQuote('ZZZZ')).toBeNull();
});

test('without a key nothing is requested', async () => {
  const fetchJson = vi.fn();
  expect(await createFinnhubPriceSource(undefined, fetchJson).fetchQuote('NVDA')).toBeNull();
  expect(fetchJson).not.toHaveBeenCalled();
});
