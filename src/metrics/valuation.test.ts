import { flagPossibleSplits } from './splits';
import { table } from './testing';
import { computeValuation } from './valuation';

const base = { revenue: [999, 10, 20, 30, 40], epsDiluted: [9, 1, 1, 1, 2], sharesDiluted: [9, 9, 9, 9, 8],
  operatingCashFlow: [99, 10, 10, 10, 10], capex: [0, 5, 5, 5, 5] };
const none = { pe: null, ps: null, pfcf: null };

test('multiples on the last four quarters', () => {
  expect(computeValuation(table(base), 100)).toEqual({ pe: 20, ps: 8, pfcf: 40 });
});

test('no multiple on losses or negative cash flow', () => {
  expect(computeValuation(table({ ...base, epsDiluted: [9, -1, -1, 1, 1], capex: [0, 50, 5, 5, 5] }), 100))
    .toEqual({ pe: null, ps: 8, pfcf: null });
});

test('nothing without a price or four quarters', () => {
  expect(computeValuation(table(base), null)).toEqual(none);
  expect(computeValuation(table({ revenue: [1, 2, 3], epsDiluted: [1, 1, 1], sharesDiluted: [1, 1, 1] }), 100)).toEqual(none);
});

test('a missing quarter leaves its multiple out', () => {
  expect(computeValuation(table({ ...base, epsDiluted: [9, 1, null, 1, 1] }), 100)).toEqual({ pe: null, ps: 8, pfcf: 40 });
});

test('no P/E when the share count jumps within the four quarters', () => {
  const t = flagPossibleSplits(table({ ...base, sharesDiluted: [9, 9, 9, 36, 36] }));
  expect(computeValuation(t, 100)).toMatchObject({ pe: null, ps: 36 });
  expect(computeValuation(flagPossibleSplits(table({ ...base, sharesDiluted: [9, 36, 36, 36, 36] })), 100).pe).toBe(20);
});
