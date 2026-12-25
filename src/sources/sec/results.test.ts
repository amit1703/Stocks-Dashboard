import { estimateNextReport, parseSubmissions } from './results';

const NVDA = ['2026-11-17', '2026-08-26', '2026-05-20', '2026-02-25', '2025-11-19'];

test('takes the industry code and the days on which results came out, newest first', () => {
  expect(parseSubmissions({ sic: '3674', filings: { recent: {
    form: ['8-K', '10-Q', '8-K', '8-K', '8-K/A'],
    items: ['2.02,9.01', '', '5.02', '2.02', '2.02'],
    reportDate: ['2026-11-17', '2026-10-25', '2026-10-01', '', '2026-05-20'],
    filingDate: ['2026-11-17', '2026-11-18', '2026-10-02', '2026-08-26', '2026-05-28'],
  } } })).toEqual({ sic: '3674', results: ['2026-11-17', '2026-08-26'] });
});

test('an answer without filings has no results', () => {
  expect(parseSubmissions({ sic: '3674' })).toEqual({ sic: '3674', results: [] });
  expect(parseSubmissions(null)).toEqual({ sic: null, results: [] });
});

test('the next report is expected on the same weekday as a year before', () => {
  expect(estimateNextReport(NVDA, '2026-12-25')).toBe('2027-02-24');
});

test('a report that came a little earlier than a year before is not expected again', () => {
  expect(estimateNextReport(NVDA, '2026-11-17')).toBe('2027-02-24');
});

test.each([
  ['nothing is known', [], '2026-12-25'],
  ['the history is shorter than a year', ['2026-11-17', '2026-08-26'], '2026-12-25'],
  ['the expected day passed without a report', NVDA, '2027-02-26'],
])('no date when %s', (_name, results, today) => {
  expect(estimateNextReport(results, today)).toBeNull();
});

test('early figures a few weeks before a report are not taken for the report', () => {
  expect(estimateNextReport(['2026-11-05', '2026-08-05', '2026-05-05', '2026-02-05', '2026-01-14', '2025-11-06'], '2026-12-25')).toBe('2027-02-04');
});
