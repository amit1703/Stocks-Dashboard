import { parseExpectations, parseTranscript } from './results';

// As Alpha Vantage answered for IBM on December 26, 2026.
const EARNINGS = { symbol: 'IBM', quarterlyEarnings: [
  { fiscalDateEnding: '2026-09-30', reportedDate: '2026-10-21', reportedEPS: '2.95', estimatedEPS: '2.88', surprise: '0.07' },
  { fiscalDateEnding: '2026-06-30', reportedDate: '2026-07-22', reportedEPS: '2.93', estimatedEPS: '2.93', surprise: '0' },
] };
const estimate = (date: string, horizon: string, revenue: string, eps: string) => ({ date, horizon, revenue_estimate_average: revenue, eps_estimate_average: eps });
const ESTIMATES = { symbol: 'IBM', estimates: [
  estimate('2026-12-31', 'fiscal year', '70537948520.00', '12.4116'), estimate('2027-03-31', 'fiscal quarter', '16536291500.00', '2.1474'),
  estimate('2026-12-31', 'fiscal quarter', '20374943740.00', '4.6238'), estimate('2026-09-30', 'fiscal quarter', '16842959380.00', '2.8722'),
] };

test('the results of a release next to what was expected, and the next quarter', () => {
  expect(parseExpectations(EARNINGS, ESTIMATES, '2026-10-21')).toEqual({
    quarterEnd: '2026-09-30', eps: { actual: 2.95, expected: 2.88 }, revenueExpected: 16842959380,
    next: { quarterEnd: '2026-12-31', revenue: 20374943740, eps: 4.6238 },
  });
});

test('nothing when the results of that day are not there yet, or have no figures', () => {
  expect(parseExpectations(EARNINGS, ESTIMATES, '2027-01-27')).toBeNull();
  expect(parseExpectations({}, {}, '2026-10-21')).toBeNull();
  const unknown = { quarterlyEarnings: [{ ...EARNINGS.quarterlyEarnings[0], estimatedEPS: 'None' }] };
  expect(parseExpectations(unknown, {}, '2026-10-21')).toBeNull();
});

test('a transcript counts only when it opens with the quarter that was asked for', () => {
  const json = { transcript: [{ speaker: 'Operator', title: 'Operator', content: 'Welcome to the Third Quarter 2026 call.' }, { speaker: 'A', title: null, content: 'Hi.' }] };
  expect(parseTranscript(json, 3)).toBe('Operator (Operator): Welcome to the Third Quarter 2026 call.\nA: Hi.');
  expect(parseTranscript(json, 2)).toBeNull();
  expect(parseTranscript({ transcript: [] }, 3)).toBeNull();
});
