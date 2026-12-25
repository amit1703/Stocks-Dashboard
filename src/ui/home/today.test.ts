import type { WatchlistItem } from '@/src/contract/types';
import { formatToday } from '@/src/i18n/labels';
import { MESSAGES } from '@/src/i18n/messages';
import type { Lang } from '@/src/i18n/lang';
import { aboutToday, daysUntil, nearReports, timeOfDay } from './today';

const DAY = '2026-12-24T00:00:00.000Z';
const NOW = Date.parse('2026-12-24T17:00:00Z');
const item = (ticker: string, change: number, report?: string, estimated = false): WatchlistItem => ({
  ticker, name: ticker, price: { value: 1, change, currency: 'USD', asOf: DAY, high52w: 1, low52w: 1, source: 'yahoo' },
  priceTrend: [], nextReport: report ? { date: report, estimated } : null,
});
const say = (lang: Lang, items: WatchlistItem[], now = NOW) =>
  aboutToday(items, MESSAGES[lang].home, lang, now).map((pieces) => pieces.map(({ text }) => text).join(''));

test('says what the list did, and names the next report while it is far', () => {
  const items = [item('AMD', 0.03, '2027-01-26'), item('NVDA', 0.01, '2027-02-24'), item('TSMC', -0.02), item('META', 0.0001)];
  expect(say('en', items)).toEqual(['In your watchlist 2 rose and 1 fell today.', 'Next report: AMD, in 33 days.']);
  expect(say('he', items)).toEqual(['ברשימה שלך 2 מניות עלו ואחת ירדה היום.', 'הדוח הבא: AMD, בעוד 33 ימים.']);
});

test('the day of a far report that is an estimate says so', () => {
  expect(say('en', [item('AMD', 0, '2027-01-27', true)])).toEqual(['Next report: AMD, around Jan 27.']);
  expect(say('he', [item('AMD', 0, '2027-01-27', true)])).toEqual(['הדוח הבא: AMD, בסביבות 27 בינו׳.']);
});

test('a report of the coming two weeks is in its own part, and not in the greeting', () => {
  const items = [item('NVDA', 0, '2027-02-24'), item('AMD', 0, '2027-01-07', true), item('META', 0, '2026-12-26'), item('TSMC', 0, '2027-01-08')];
  expect(nearReports(items, NOW).map(({ ticker }) => ticker)).toEqual(['META', 'AMD']);
  expect(say('en', items)).toEqual([]);
});

test('the Hebrew counts one and many', () => {
  expect(say('he', [item('A', 0.1), item('B', -0.1), item('C', -0.1)])).toEqual(['ברשימה שלך מניה אחת עלתה ו-2 ירדו היום.']);
  expect(say('he', [item('B', -0.1), item('C', -0.1)])).toEqual(['ברשימה שלך 2 מניות ירדו היום.']);
  expect(say('he', [item('B', -0.1)])).toEqual(['ברשימה שלך מניה אחת ירדה היום.']);
});

test('on a day without trading it speaks of the last one', () => {
  expect(say('en', [item('B', -0.1)], Date.parse('2026-12-26T12:00:00Z'))).toEqual(['In your watchlist 1 fell on the last trading day.']);
});

test('leaves out what is not known', () => {
  expect(say('en', [])).toEqual([]);
  expect(say('en', [item('AMD', 0)])).toEqual([]);
});

test('days are counted in New York, and the greeting by the clock of the reader', () => {
  expect(daysUntil('2026-12-26', Date.parse('2026-12-25T02:00:00Z'))).toBe(2);
  expect([4, 5, 11, 12, 16, 17, 23].map(timeOfDay)).toEqual(['evening', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening']);
  expect(formatToday(new Date(2026, 11, 25), 'he')).toBe('יום שישי, 25 בדצמבר');
});
