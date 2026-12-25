import { anchorsOf, sessionDay } from './anchors';

const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 1000;

test('the day of an hour is its New York date', () => {
  expect(sessionDay(Date.parse('2026-12-23T19:30:00Z') / 1000)).toBe(day('2026-12-23'));
  expect(sessionDay(day('2026-12-23'))).toBe(day('2026-12-23'));
});

test('only the marks that are anchors start a VWAP', () => {
  expect(anchorsOf([{ id: 1, ticker: 'NVDA', kind: 'level', value: 5 }, { id: 2, ticker: 'NVDA', kind: 'anchor', value: 7 }]))
    .toEqual([{ id: 'anchor-2', t: 7, markId: 2 }]);
});
