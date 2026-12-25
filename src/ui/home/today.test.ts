import type { MarketIndex, WatchlistItem } from '@/src/contract/types';
import { formatToday } from '@/src/i18n/labels';
import { MESSAGES } from '@/src/i18n/messages';
import type { Lang } from '@/src/i18n/lang';
import { aboutToday, daysUntil, marketMove, timeOfDay } from './today';

const DAY = '2026-12-24T00:00:00.000Z';
const NOW = Date.parse('2026-12-24T17:00:00Z');
const index = (change: number | null): MarketIndex => ({ id: 'sp500', value: 7000, change, asOf: DAY, trend: [] });
const item = (ticker: string, change: number, report?: string, estimated = false): WatchlistItem => ({
  ticker, name: ticker, price: { value: 1, change, currency: 'USD', asOf: DAY, high52w: 1, low52w: 1, source: 'yahoo' },
  priceTrend: [], revenueGrowthYoY: null, nextReport: report ? { date: report, estimated } : null,
});
const say = (lang: Lang, indexes: MarketIndex[], items: WatchlistItem[], now = NOW) =>
  aboutToday(indexes, items, MESSAGES[lang].home, now).map((pieces) => pieces.map(({ text }) => text).join(''));

test('the market is up or down when no index says otherwise', () => {
  expect(marketMove([index(0.01), index(0.0005)])).toBe('up');
  expect(marketMove([index(-0.01), index(-0.02)])).toBe('down');
  expect(marketMove([index(0.01), index(-0.02)])).toBe('mixed');
  expect(marketMove([index(0.0004), index(-0.0004)])).toBe('flat');
  expect(marketMove([index(null)])).toBeNull();
});

test('says what the market and the list did, and which report is near', () => {
  const items = [item('AMD', 0.03, '2026-12-25'), item('NVDA', 0.01), item('TSMC', -0.02), item('META', 0.0001)];
  expect(say('en', [index(0.01)], items)).toEqual(['The market rose today.', 'In your watchlist 2 rose and 1 fell.', 'AMD reports tomorrow.']);
  expect(say('he', [index(0.01)], items)).toEqual(['השוק עלה היום.', 'ברשימה שלך 2 מניות עלו ואחת ירדה.', 'הדוח של AMD צפוי מחר.']);
});

test('the Hebrew counts one and many', () => {
  expect(say('he', [], [item('A', 0.1), item('B', -0.1), item('C', -0.1)])).toEqual(['ברשימה שלך מניה אחת עלתה ו-2 ירדו.']);
  expect(say('he', [], [item('B', -0.1), item('C', -0.1)])).toEqual(['ברשימה שלך 2 מניות ירדו.']);
  expect(say('he', [], [item('B', -0.1)])).toEqual(['ברשימה שלך מניה אחת ירדה.']);
});

test('on a day without trading it speaks of the last one', () => {
  expect(say('en', [index(-0.01)], [], Date.parse('2026-12-26T12:00:00Z'))).toEqual(['The market fell on the last trading day.']);
});

test('leaves out what is not known, a far report and an estimated one', () => {
  expect(say('en', [], [])).toEqual([]);
  expect(say('en', [], [item('AMD', 0, '2027-02-02'), item('NVDA', 0, '2026-12-26', true)])).toEqual([]);
});

test('days are counted in New York, and the greeting by the clock of the reader', () => {
  expect(daysUntil('2026-12-26', Date.parse('2026-12-25T02:00:00Z'))).toBe(2);
  expect([4, 5, 11, 12, 16, 17, 23].map(timeOfDay)).toEqual(['evening', 'morning', 'morning', 'afternoon', 'afternoon', 'evening', 'evening']);
  expect(formatToday(new Date(2026, 11, 25), 'he')).toBe('יום שישי, 25 בדצמבר');
});
