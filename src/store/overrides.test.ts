import type { RawFact } from '@/src/sources/types';
import { applyHistoryStart, getOverride } from './overrides';

test('returns the override of a company whatever the case of the ticker', () => {
  expect(getOverride('NVDA').splits).toEqual([{ date: '2021-07-20', ratio: 4 }, { date: '2024-06-10', ratio: 10 }]);
  expect(getOverride('nbis')).toMatchObject({ companyType: 'hyperscaler', historyStart: '2024-01-01' });
  for (const t of ['MSFT', 'AMZN', 'GOOGL', 'META', 'ORCL']) expect(getOverride(t).companyType).toBe('hyperscaler');
});

test('a company without an override gets an empty one', () => {
  expect(getOverride('ZZZZ')).toEqual({});
  expect(getOverride('constructor')).toEqual({});
});

test('applyHistoryStart drops facts that end before the date', () => {
  const fact = (end: string): RawFact => ({
    metric: 'cash', start: null, end, value: 1, currency: 'USD', form: '20-F', filed: end, source: 'sec' });
  const facts = [fact('2023-12-31'), fact('2024-01-01'), fact('2024-03-31')];
  expect(applyHistoryStart(facts, '2024-01-01').map((f) => f.end)).toEqual(['2024-01-01', '2024-03-31']);
  expect(applyHistoryStart(facts)).toEqual(facts);
});
