import type { WatchlistItem } from '@/src/contract/types';
import { formatToday } from '@/src/i18n/labels';
import { daysUntil, nearReports, timeOfDay } from './today';

const DAY = '2026-12-24T00:00:00.000Z';
const NOW = Date.parse('2026-12-24T17:00:00Z');
const item = (ticker: string, change: number, report?: string, estimated = false): WatchlistItem => ({
  ticker, name: ticker, price: { value: 1, change, currency: 'USD', asOf: DAY, high52w: 1, low52w: 1, source: 'yahoo' },
  priceTrend: [], nextReport: report ? { date: report, estimated } : null,
});
test('the reports of the coming two weeks have a part of their own, the nearest first', () => {
  const items = [item('NVDA', 0, '2027-02-24'), item('AMD', 0, '2027-01-07', true), item('META', 0, '2026-12-26'), item('TSMC', 0, '2027-01-08')];
  expect(nearReports(items, NOW).map(({ ticker }) => ticker)).toEqual(['META', 'AMD']);
});

test('days are counted in New York, and the greeting by the clock of the reader', () => {
  expect(daysUntil('2026-12-26', Date.parse('2026-12-25T02:00:00Z'))).toBe(2);
  expect([4, 5, 11, 12, 16, 17, 23].map(timeOfDay)).toEqual(['evening', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening']);
  expect(formatToday(new Date(2026, 11, 25), 'he')).toBe('יום שישי, 25 בדצמבר');
});
