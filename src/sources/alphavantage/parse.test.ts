import balance from '@/fixtures/alphavantage/BALANCE_SHEET.sample.json';
import cashFlow from '@/fixtures/alphavantage/CASH_FLOW.sample.json';
import income from '@/fixtures/alphavantage/INCOME_STATEMENT.sample.json';
import { parseAlphaVantage } from './parse';

const facts = parseAlphaVantage(income, balance, cashFlow);
const values = (metric: string) => facts.filter((f) => f.metric === metric).map((f) => [f.end, f.value]);

test('emits one revenue fact per quarter, oldest first, with the start of each quarter', () => {
  expect(facts.filter((f) => f.metric === 'revenue')).toEqual([
    { metric: 'revenue', start: '2026-01-01', end: '2026-03-31', value: 100_000_000 },
    { metric: 'revenue', start: '2026-04-01', end: '2026-06-30', value: 120_000_000 },
    { metric: 'revenue', start: '2026-07-01', end: '2026-09-30', value: 150_000_000 },
  ].map((f) => ({ ...f, currency: 'USD', form: 'AV', filed: f.end, source: 'alphavantage' })));
});

test('skips None and absent fields instead of emitting zero', () => {
  expect(values('rnd')).toEqual([['2026-06-30', 28_000_000], ['2026-09-30', 30_000_000]]);
  expect(values('shortTermInvestments')).toEqual([['2026-03-31', 40_000_000]]);
  expect(values('inventory')).toEqual([]);
  expect(values('epsDiluted')).toEqual([]);
});

test('capex is positive whichever sign it is reported with', () => {
  expect(values('capex').map(([, v]) => v)).toEqual([200_000_000, 250_000_000, 300_000_000]);
});

test('balance sheet facts have no start, and share counts have no currency', () => {
  expect(facts.find((f) => f.metric === 'cash')).toMatchObject({ start: null, currency: 'USD', value: 550_000_000 });
  expect(facts.find((f) => f.metric === 'sharesDiluted'))
    .toMatchObject({ start: '2026-01-01', currency: null, value: 236_000_000 });
});

test('a missing quarter does not stretch the next one', () => {
  const gap = { quarterlyReports: [income.quarterlyReports[0], income.quarterlyReports[2]] };
  expect(parseAlphaVantage(gap, {}, {}).filter((f) => f.metric === 'revenue').map((f) => f.start))
    .toEqual(['2026-01-01', '2026-07-01']);
});

test('the quarter start is right after months of different lengths', () => {
  const one = (fiscalDateEnding: string) => parseAlphaVantage(
    { quarterlyReports: [{ fiscalDateEnding, reportedCurrency: 'USD', totalRevenue: '1' }] }, {}, {})[0].start;
  expect(one('2026-05-31')).toBe('2026-03-01');
  expect(one('2026-12-31')).toBe('2026-10-01');
  expect(one('2026-10-25')).toBe('2026-07-26');
});
