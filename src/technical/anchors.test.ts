import { fromCloses } from '@/fixtures/technical/synthetic';
import { findAnchors, sessionDay } from './anchors';

const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 1000;
// Weekdays up to Thursday, December 24, 2026.
const daily = fromCloses(Array.from({ length: 400 }, (_, i) => (i === 300 ? 50 : i === 350 ? 150 : 100)));
const results = (...at: string[]) => findAnchors(daily, at, []).find((a) => a.kind === 'earnings')?.t;

test('the year, and the highest and the lowest bar of the last 252', () => {
  const anchors = Object.fromEntries(findAnchors(daily, [], []).map((a) => [a.kind, a.t]));
  expect(anchors).toEqual({ ytd: day('2026-01-01'), high52w: daily[350].t, low52w: daily[300].t });
});

test('results are anchored to the first session that could react to them', () => {
  expect(results('2026-11-18T21:20:00.000Z')).toBe(day('2026-11-19'));   // 16:20 New York
  expect(results('2026-11-18T12:00:00.000Z')).toBe(day('2026-11-18'));   // before the open
  expect(results('2026-11-20T22:00:00.000Z')).toBe(day('2026-11-23'));   // a Friday evening
  expect(results('2026-08-19T12:00:00.000Z', '2026-11-18T12:00:00.000Z')).toBe(day('2026-11-18'));
});

test('results that nothing has reacted to yet leave the ones before them, and very old ones are left out', () => {
  expect(results('2026-12-24T21:30:00.000Z', '2026-08-19T12:00:00.000Z')).toBe(day('2026-08-19'));
  expect(results('2001-01-01T12:00:00.000Z')).toBeUndefined();
});

test('the day of an hour is its New York date', () => {
  expect(sessionDay(Date.parse('2026-12-23T19:30:00Z') / 1000)).toBe(day('2026-12-23'));
  expect(sessionDay(day('2026-12-23'))).toBe(day('2026-12-23'));
});
