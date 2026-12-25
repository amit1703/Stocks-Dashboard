import { buildTables, type PeriodTable } from './derive';
import { adjustFactsForSplits, flagPossibleSplits } from './splits';
import { fact, NVDA_SPLITS, recordedFacts, table } from './testing';

const flagged = (t: PeriodTable, metric: 'sharesDiluted' | 'epsDiluted') =>
  t.periods.filter((_, i) => t.values[metric]![i]?.flags.includes('possibleSplit')).map((p) => p.key);

const { quarterly, annual } = buildTables(adjustFactsForSplits(recordedFacts('NVDA'), NVDA_SPLITS), 1);
const eps = (t: PeriodTable, key: string) => t.values.epsDiluted![t.periods.findIndex((p) => p.key === key)]!;

test('NVDA has no cliffs in shares, in quarters and in years', () => {
  for (const { values } of [quarterly, annual]) {
    const shares = values.sharesDiluted!.map((v) => v!.value);
    for (let i = 1; i < shares.length; i++) expect(Math.abs(shares[i] / shares[i - 1] - 1)).toBeLessThan(0.1);
  }
  expect(flagged(flagPossibleSplits(quarterly), 'sharesDiluted')).toEqual([]);
});

test('figures restated in a later filing are not adjusted a second time', () => {
  // FY2024 was filed at $11.93 before the 10-for-1 split, and again at $1.19 after it.
  expect(eps(annual, 'FY2024')).toEqual({ value: 1.19, source: 'sec', flags: [] });
  // FY2022 was last filed before that split.
  expect(eps(annual, 'FY2022').value).toBeCloseTo(0.385);
  expect(eps(annual, 'FY2022').flags).toEqual(['splitAdjusted']);
  // Nvidia reported $0.57 for this quarter before the split.
  expect(eps(quarterly, 'FY2023-Q4').value).toBeCloseTo(0.057);
  expect(eps(quarterly, 'FY2023-Q4').flags).toEqual(['derived', 'splitAdjusted']);
});

test('several splits after a filing are combined, and other metrics are left alone', () => {
  const facts = [fact('sharesDiluted', '2021-02-01', '2021-05-02', 632), fact('epsDiluted', '2021-02-01', '2021-05-02', 3.2),
    fact('revenue', '2021-02-01', '2021-05-02', 5661)];
  const result = adjustFactsForSplits(facts, NVDA_SPLITS);
  expect(result.map((f) => f.value)).toEqual([632 * 40, 3.2 / 40, 5661]);
  expect(facts[0].value).toBe(632);
});

/** The same table from a source that gives no evidence of splits. */
const elsewhere = (t: PeriodTable): PeriodTable => ({ ...t, values: Object.fromEntries(Object.entries(t.values).map(([metric, row]) =>
  [metric, row.map((cell) => cell && { ...cell, source: 'alphavantage' as const })])) });

test('a jump in the SEC figures is new shares, unless the counts before it are on an unclear basis', () => {
  const listing = table({ sharesDiluted: [100, 220, 230], epsDiluted: [1, 1, 1] }); // SoFi and Robinhood in 2021
  expect(flagged(flagPossibleSplits(listing), 'sharesDiluted')).toEqual([]);
  listing.values.sharesDiluted![0]!.unclearBasis = true;
  expect(flagged(flagPossibleSplits(listing), 'sharesDiluted')).toEqual(['FY2024-Q2']);
});

test('a jump is found across a missing quarter, and for a reverse split', () => {
  expect(flagged(flagPossibleSplits(elsewhere(table({ sharesDiluted: [100, null, 200], epsDiluted: [2, 2, 1] }))), 'sharesDiluted')).toEqual(['FY2024-Q3']);
  expect(flagged(flagPossibleSplits(elsewhere(table({ sharesDiluted: [100, 50, 51], epsDiluted: [1, 2, 2] }))), 'epsDiluted')).toEqual(['FY2024-Q2']);
  expect(flagged(flagPossibleSplits(elsewhere(table({ sharesDiluted: [100, 130, 95], epsDiluted: [1, 1, 1] }))), 'sharesDiluted')).toEqual([]);
});
