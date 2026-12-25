// @vitest-environment node
import { fromCloses } from '@/fixtures/technical/synthetic';
import { quoteOf } from './prices';

const stored = (closes: number[], stale = false) => ({ candles: fromCloses(closes), source: 'yahoo' as const, fetchedAt: '2026-12-24T21:30:00.000Z', stale });

test('the price is the last close, with its change from the one before', () => {
  expect(quoteOf(stored([100, 110, 99]))).toEqual({
    value: 99, currency: 'USD', asOf: '2026-12-24T00:00:00.000Z', source: 'yahoo',
    change: expect.closeTo(-0.1), high52w: 110.5, low52w: 98.5, trend: [100, 110, 99],
  });
});

test('the range is of the last year, and the line of the last three months', () => {
  const quote = quoteOf(stored([500, ...Array.from({ length: 252 }, (_, i) => 100 + i)]));
  expect(quote).toMatchObject({ high52w: 351.5, low52w: 99.5 });
  expect(quote.trend).toHaveLength(63);
  expect(quote.trend.at(-1)).toBe(351);
});

test('a stock on its first day has no change', () => {
  expect(quoteOf(stored([100])).change).toBeNull();
});
