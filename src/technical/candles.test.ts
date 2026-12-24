import type { Candle } from './types';
import { aggregateFourHour, aggregateWeekly, isBarComplete, isRegularSession, sessionsOf } from './candles';

const utc = (iso: string) => Date.parse(iso) / 1000;
const DAY = 86_400;
const bar = (t: number, i: number): Candle => ({ t, o: 100 + i, h: 110 + i, l: 90 + i, c: 105 + i, v: 1000 + i });
/** Hourly bars of a December session, the first at 09:30 New York (14:30 UTC). */
const session = (date: string, bars = 7) => Array.from({ length: bars }, (_, i) => bar(utc(`${date}T14:30Z`) + i * 3600, i));

const monday = utc('2026-12-14T00:00Z');
const twoWeeks = [0, 1, 2, 3, 4, 7, 8, 9, 10, 11].map((d, i) => bar(monday + d * DAY, i));

test('weekly candles join the days from Monday to Friday', () => {
  expect(aggregateWeekly(twoWeeks)).toEqual([
    { t: monday, o: 100, h: 114, l: 90, c: 109, v: 5010 },
    { t: monday + 7 * DAY, o: 105, h: 119, l: 95, c: 114, v: 5035 },
  ]);
});

test('a week without its Monday starts on Tuesday', () => {
  expect(aggregateWeekly(twoWeeks.slice(1)).map((c) => c.t)).toEqual([monday + DAY, monday + 7 * DAY]);
  expect(aggregateWeekly([])).toEqual([]);
});

test('4-hour candles are two a session', () => {
  const candles = aggregateFourHour([...session('2026-12-22'), ...session('2026-12-23')]);
  expect(candles.map((c) => c.t)).toEqual(
    ['2026-12-22T14:30Z', '2026-12-22T18:30Z', '2026-12-23T14:30Z', '2026-12-23T18:30Z'].map(utc));
  expect(candles[0]).toEqual({ t: utc('2026-12-22T14:30Z'), o: 100, h: 113, l: 90, c: 108, v: 4006 });
  expect(candles[1]).toEqual({ t: utc('2026-12-22T18:30Z'), o: 104, h: 116, l: 94, c: 111, v: 3015 });
});

test('an unfinished session gives one 4-hour candle', () => {
  expect(aggregateFourHour(session('2026-12-23', 3))).toHaveLength(1);
});

test('sessions are split by New York date', () => {
  const bars = ['2026-12-23T20:55Z', '2026-12-24T14:30Z', '2026-12-24T14:35Z'].map((iso, i) => bar(utc(iso), i));
  expect(sessionsOf(bars)).toEqual([[bars[0]], [bars[1], bars[2]]]);
});

test.each([
  ['2026-12-24T15:00Z', true],
  ['2026-12-24T14:29Z', false],
  ['2026-12-24T14:30Z', true],
  ['2026-12-24T21:00Z', false],
  ['2026-12-24T21:30Z', false],
  ['2026-12-26T15:00Z', false],
  ['2026-07-01T13:45Z', true],
])('the regular session at %s: %s', (iso, open) => {
  expect(isRegularSession(new Date(iso))).toBe(open);
});

test.each([
  ['1d', '2026-12-24T00:00Z', '2026-12-24T15:00Z', false],
  ['1d', '2026-12-24T00:00Z', '2026-12-24T21:01Z', true],
  ['1d', '2026-12-23T00:00Z', '2026-12-24T15:00Z', true],
  ['1d', '2026-12-24T00:00Z', '2026-12-25T01:00Z', true],
  ['1h', '2026-12-24T15:30Z', '2026-12-24T16:29Z', false],
  ['1h', '2026-12-24T15:30Z', '2026-12-24T16:30Z', true],
  ['1h', '2026-12-24T20:30Z', '2026-12-24T21:00Z', true],
  ['4h', '2026-12-24T14:30Z', '2026-12-24T18:29Z', false],
  ['4h', '2026-12-24T14:30Z', '2026-12-24T18:30Z', true],
  ['4h', '2026-12-24T18:30Z', '2026-12-24T20:59Z', false],
  ['4h', '2026-12-24T18:30Z', '2026-12-24T21:00Z', true],
  ['4h', '2026-12-23T18:30Z', '2026-12-24T14:40Z', true],
] as const)('a %s bar of %s is complete at %s: %s', (timeframe, t, now, complete) => {
  expect(isBarComplete(utc(t), timeframe, new Date(now))).toBe(complete);
});
