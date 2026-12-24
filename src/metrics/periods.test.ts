import { detectFiscalYearEndMonth, fiscalPosition, makePeriod } from './periods';
import { fact, recordedFacts } from './testing';

test.each([['NVDA', 1], ['MSFT', 6], ['AMD', 12], ['SNOW', 1], ['NBIS', 12]] as const)(
  'the fiscal year of %s ends in month %i', (ticker, month) => {
    expect(detectFiscalYearEndMonth(recordedFacts(ticker))).toBe(month);
  });

test('a year that ends in the first days of a month belongs to the month before', () => {
  expect(detectFiscalYearEndMonth([fact('revenue', '2025-08-29', '2026-09-03', 1)])).toBe(8);
});

test('a company without annual revenue is placed by its net income', () => {
  expect(detectFiscalYearEndMonth([fact('netIncome', '2024-07-01', '2025-06-30', -1)])).toBe(6);
});

test('without annual figures the fiscal year is the calendar year', () => {
  expect(detectFiscalYearEndMonth([fact('revenue', '2025-04-01', '2025-06-30', 1)])).toBe(12);
});

test.each([
  ['2026-10-25', 1, 2027, 3], // NVDA
  ['2026-01-25', 1, 2026, 4],
  ['2026-04-26', 1, 2027, 1],
  ['2026-09-30', 6, 2027, 1], // MSFT
  ['2026-06-30', 6, 2026, 4],
  ['2022-12-31', 12, 2022, 4], // AMD, 53 weeks
  ['2023-04-01', 12, 2023, 1],
  ['2021-01-02', 12, 2020, 4],
  ['2026-09-03', 8, 2026, 4], // MU
  ['2026-12-03', 8, 2027, 1],
])('%s with year end month %i is in fiscal %i, quarter %i', (end, month, fiscalYear, quarter) => {
  expect(fiscalPosition(end, month)).toEqual({ fiscalYear, quarter });
});

test('makePeriod', () => {
  expect(makePeriod('2026-07-27', '2026-10-25', 1, 3)).toEqual({
    key: 'FY2027-Q3', fiscalYear: 2027, fiscalQuarter: 3, label: 'Q3 FY27',
    start: '2026-07-27', end: '2026-10-25', calendarLabel: 'Aug–Oct 2026' });
  expect(makePeriod('2025-01-27', '2026-01-25', 1, null)).toMatchObject({
    key: 'FY2026', fiscalQuarter: null, label: 'FY26', calendarLabel: 'Feb 2025–Jan 2026' });
});
