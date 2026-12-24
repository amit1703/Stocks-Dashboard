import { buildTables, type PeriodTable } from './derive';
import { adjustFactsForSplits, flagPossibleSplits } from './splits';
import { fact, NVDA_SPLITS, recordedFacts, table } from './testing';

const raw = recordedFacts('NVDA');
const unadjusted = buildTables(raw, 1);
const adjusted = buildTables(adjustFactsForSplits(raw, NVDA_SPLITS), 1);
const flagged = (t: PeriodTable, metric: 'sharesDiluted' | 'epsDiluted') =>
  t.periods.filter((_, i) => t.values[metric]![i]?.flags.includes('possibleSplit')).map((p) => p.key);

test('NVDA has no cliffs in shares, in quarters and in years', () => {
  for (const { values } of [adjusted.quarterly, adjusted.annual]) {
    const shares = values.sharesDiluted!.map((v) => v!.value);
    for (let i = 1; i < shares.length; i++) expect(Math.abs(shares[i] / shares[i - 1] - 1)).toBeLessThan(0.1);
  }
});

test('figures restated in a later filing are not adjusted a second time', () => {
  const year = (key: string) => adjusted.annual.periods.findIndex((p) => p.key === key);
  // FY2024 was filed at $11.93 before the 10-for-1 split, and again at $1.19 after it.
  expect(adjusted.annual.values.epsDiluted![year('FY2024')]).toEqual({ value: 1.19, source: 'sec', flags: [] });
  // FY2022 was last filed before that split.
  expect(adjusted.annual.values.epsDiluted![year('FY2022')]!.value).toBeCloseTo(0.385);
  expect(adjusted.annual.values.epsDiluted![year('FY2022')]!.flags).toEqual(['splitAdjusted']);
});

test('quarters derived from filings before and after a split use one basis', () => {
  const i = adjusted.quarterly.periods.findIndex((p) => p.key === 'FY2023-Q4');
  // 0.17 for the year, restated, minus 0.64, 0.26 and 0.27 as first filed. Nvidia reported 0.57 before the split.
  expect(adjusted.quarterly.values.epsDiluted![i]!.value).toBeCloseTo(0.053);
  expect(adjusted.quarterly.values.epsDiluted![i]!.flags).toEqual(['derived', 'splitAdjusted']);
});

test('several splits after a filing are combined, and other metrics are left alone', () => {
  const facts = [fact('sharesDiluted', '2021-02-01', '2021-05-02', 632), fact('epsDiluted', '2021-02-01', '2021-05-02', 3.2),
    fact('revenue', '2021-02-01', '2021-05-02', 5661)];
  const result = adjustFactsForSplits(facts, NVDA_SPLITS);
  expect(result.map((f) => f.value)).toEqual([632 * 40, 3.2 / 40, 5661]);
  expect(facts[0].value).toBe(632);
});

test('an unadjusted split is flagged on shares and EPS, an adjusted one is not', () => {
  expect(flagged(flagPossibleSplits(unadjusted.quarterly), 'sharesDiluted').length).toBeGreaterThan(0);
  expect(flagged(flagPossibleSplits(unadjusted.quarterly), 'epsDiluted')).toEqual(flagged(flagPossibleSplits(unadjusted.quarterly), 'sharesDiluted'));
  expect(flagged(flagPossibleSplits(adjusted.quarterly), 'sharesDiluted')).toEqual([]);
});

test('a jump is found across a missing quarter, and for a reverse split', () => {
  expect(flagged(flagPossibleSplits(table({ sharesDiluted: [100, null, 200], epsDiluted: [2, 2, 1] })), 'sharesDiluted')).toEqual(['FY2024-Q3']);
  expect(flagged(flagPossibleSplits(table({ sharesDiluted: [100, 50, 51], epsDiluted: [1, 2, 2] })), 'epsDiluted')).toEqual(['FY2024-Q2']);
  expect(flagged(flagPossibleSplits(table({ sharesDiluted: [100, 130, 95], epsDiluted: [1, 1, 1] })), 'sharesDiluted')).toEqual([]);
});
