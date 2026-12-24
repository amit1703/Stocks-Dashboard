import { buildTables, type PeriodTable } from './derive';
import type { BaseMetricId } from '@/src/contract/ids';
import { fact, recordedFacts } from './testing';

const nvda = buildTables(recordedFacts('NVDA'), 1);
const cell = (t: PeriodTable, metric: BaseMetricId, key: string) =>
  t.values[metric]![t.periods.findIndex((p) => p.key === key)];

describe('recorded filings', () => {
  test('NVDA has 24 quarters and 6 years, so that the oldest shown one has a year of history', () => {
    expect(nvda.quarterly.periods).toHaveLength(24);
    expect(nvda.annual.periods).toHaveLength(6);
    expect(nvda.annual.periods.at(-1)!.key).toBe('FY2026');
    expect(nvda.quarterly.periods.at(-1)).toMatchObject({
      key: 'FY2027-Q3', label: 'Q3 FY27', fiscalQuarter: 3, end: '2026-10-25', calendarLabel: 'Aug–Oct 2026' });
  });

  test('reported quarters are used, and the fourth is derived', () => {
    expect(cell(nvda.quarterly, 'revenue', 'FY2027-Q3')).toEqual({ value: 115_844_000_000, source: 'sec', flags: [] });
    expect(cell(nvda.quarterly, 'revenue', 'FY2026-Q4')).toEqual({ value: 68_127_000_000, source: 'sec', flags: ['derived'] });
    expect(cell(nvda.annual, 'revenue', 'FY2026')).toEqual({ value: 215_938_000_000, source: 'sec', flags: [] });
  });

  test('cash flow, reported only for the year to date, becomes single quarters', () => {
    expect(cell(nvda.quarterly, 'operatingCashFlow', 'FY2027-Q1')!.value).toBe(50_344_000_000);
    expect(cell(nvda.quarterly, 'operatingCashFlow', 'FY2027-Q2')).toMatchObject({ value: 24_077_000_000, flags: ['derived'] });
    expect(cell(nvda.quarterly, 'operatingCashFlow', 'FY2027-Q3')!.value).toBe(48_254_000_000);
  });

  test('fourth quarter EPS and shares', () => {
    expect(cell(nvda.quarterly, 'epsDiluted', 'FY2026-Q4')!.value).toBeCloseTo(4.9 - 0.76 - 1.08 - 1.3);
    expect(cell(nvda.quarterly, 'sharesDiluted', 'FY2026-Q4')).toMatchObject({ value: 24_514_000_000, flags: ['derived'] });
  });

  test('balance-sheet figures are those of the period end', () => {
    expect(cell(nvda.quarterly, 'inventory', 'FY2027-Q3')).toMatchObject({ value: 39_724_000_000, flags: [] });
  });

  test.each([
    // These two gaps are in the filings: the figures were never tagged.
    ['NVDA', 1, { capex: ['FY2023-Q1', 'FY2023-Q2', 'FY2023-Q3'] }],
    ['MSFT', 6, {}], ['AMD', 12, {}],
    ['SNOW', 1, { sharesDiluted: ['FY2025-Q1'] }],
  ] as [Parameters<typeof recordedFacts>[0], number, Partial<Record<BaseMetricId, string[]>>][])(
    '%s: quarters follow each other, only figures missing from the filings are null, and quarters add up to the year', (ticker, month, gaps) => {
      const { quarterly, annual } = buildTables(recordedFacts(ticker), month);
      for (let i = 1; i < quarterly.periods.length; i++) {
        expect(Date.parse(quarterly.periods[i].start) - Date.parse(quarterly.periods[i - 1].end)).toBe(24 * 60 * 60 * 1000);
      }
      for (const metric of ['revenue', 'netIncome', 'operatingCashFlow', 'capex', 'sbc', 'epsDiluted', 'sharesDiluted', 'cash'] as const) {
        const missing = quarterly.periods.filter((_, i) => i >= 4 && quarterly.values[metric]![i] === null);
        expect(missing.map((p) => p.key)).toEqual(gaps[metric] ?? []);
      }
      const { fiscalYear } = annual.periods.at(-1)!;
      for (const metric of ['revenue', 'operatingCashFlow', 'sbc'] as const) {
        const total = [1, 2, 3, 4].reduce((sum, q) => sum + cell(quarterly, metric, `FY${fiscalYear}-Q${q}`)!.value, 0);
        expect(total).toBeCloseTo(annual.values[metric]!.at(-1)!.value, 0);
      }
    });

  test('a metric the company does not report is absent', () => {
    expect(buildTables(recordedFacts('SNOW'), 1).quarterly.values).not.toHaveProperty('inventory');
  });

  test('a company that files once a year has no quarters', () => {
    const { quarterly, annual } = buildTables(recordedFacts('NBIS'), 12);
    expect(quarterly).toEqual({ periods: [], values: {} });
    expect(annual.periods.at(-1)!.key).toBe('FY2025');
    expect(buildTables(recordedFacts('TSM'), 12).quarterly.periods).toEqual([]); // has one half-year figure
  });
});

describe('incomplete filings', () => {
  const q = (n: number, value: number, year = 2025) => fact('revenue',
    `${year}-${['01-01', '04-01', '07-01', '10-01'][n - 1]}`, `${year}-${['03-31', '06-30', '09-30', '12-31'][n - 1]}`, value);

  test('a quarter derived by the source is marked, and gives way to a reported one', () => {
    const derived = { ...q(2, 11), derived: true };
    expect(buildTables([q(1, 10), derived], 12).quarterly.values.revenue![1]).toMatchObject({ value: 11, flags: ['derived'] });
    expect(buildTables([q(1, 10), q(2, 12), derived], 12).quarterly.values.revenue![1]).toMatchObject({ value: 12, flags: [] });
  });

  test('fourth quarter EPS and shares in the year of an IPO (Astera Labs 2024)', () => {
    const dates = [['2024-01-01', '2024-03-31'], ['2024-04-01', '2024-06-30'], ['2024-07-01', '2024-09-30'], ['2024-01-01', '2024-12-31']];
    const rows = (metric: BaseMetricId, values: number[]) => values.map((v, i) => fact(metric, dates[i][0], dates[i][1], v));
    const { quarterly } = buildTables([...rows('netIncome', [-93, -7.5, -7.6, -83.4]), ...rows('epsDiluted', [-1.77, -0.05, -0.05, -0.64]),
      ...rows('sharesDiluted', [52.5, 155.2, 156.8, 131.3])], 12);
    expect(quarterly.values.sharesDiluted![3]!.value).toBeCloseTo(160.7);
    expect(quarterly.values.epsDiluted![3]!.value).toBeCloseTo(24.7 / 160.7); // not -0.64 + 1.87
    expect(quarterly.values.epsDiluted![3]!.flags).toEqual(['derived']);
  });

  test('a fourth quarter share count that cannot be estimated leaves EPS out too', () => {
    const dates = [['2024-01-01', '2024-03-31'], ['2024-04-01', '2024-06-30'], ['2024-07-01', '2024-09-30'], ['2024-01-01', '2024-12-31']];
    const rows = (metric: BaseMetricId, values: number[]) => values.map((v, i) => fact(metric, dates[i][0], dates[i][1], v));
    const { quarterly } = buildTables([...rows('netIncome', [1, 1, 1, 4]), ...rows('epsDiluted', [1, 1, 1, 4]),
      ...rows('sharesDiluted', [100, 100, 100, 300])], 12);
    expect([quarterly.values.sharesDiluted![3], quarterly.values.epsDiluted![3]]).toEqual([null, null]);
  });

  test('a value that cannot be derived is null', () => {
    const { quarterly } = buildTables([q(1, 10), q(2, 11), q(3, 12),
      fact('capex', '2025-01-01', '2025-03-31', 1), fact('capex', '2025-01-01', '2025-09-30', 6)], 12);
    expect(quarterly.values.capex!.map((v) => v?.value ?? null)).toEqual([1, null, null]);
  });

  test('the fourth quarter comes from the first three when there is no nine-month total', () => {
    const { quarterly } = buildTables([q(1, 10), q(2, 11), q(3, 12), fact('revenue', '2025-01-01', '2025-12-31', 46)], 12);
    expect(quarterly.periods.at(-1)).toMatchObject({ key: 'FY2025-Q4', start: '2025-10-01', end: '2025-12-31' });
    expect(quarterly.values.revenue!.at(-1)).toMatchObject({ value: 13, flags: ['derived'] });
  });

  test('a quarter missing between two others is kept as an empty period', () => {
    const { quarterly } = buildTables([q(1, 10), q(3, 12)], 12);
    expect(quarterly.periods.map((p) => p.key)).toEqual(['FY2025-Q1', 'FY2025-Q2', 'FY2025-Q3']);
    expect(quarterly.periods[1]).toMatchObject({ start: '2025-04-01', end: '2025-06-30', calendarLabel: 'Apr–Jun 2025' });
    expect(quarterly.values.revenue![1]).toBeNull();
  });

  test('several missing quarters', () => {
    const { quarterly } = buildTables([q(1, 10), q(1, 20, 2026)], 12);
    expect(quarterly.periods.map((p) => p.key)).toEqual(['FY2025-Q1', 'FY2025-Q2', 'FY2025-Q3', 'FY2025-Q4', 'FY2026-Q1']);
  });

  test('a balance sheet dated up to three days from the period end belongs to it', () => {
    const { quarterly } = buildTables([q(1, 10), q(2, 10), fact('cash', null, '2025-03-29', 5), fact('cash', null, '2025-06-20', 6)], 12);
    expect(quarterly.values.cash!.map((v) => v?.value ?? null)).toEqual([5, null]);
  });

  test('no facts', () => {
    expect(buildTables([], 12)).toEqual({ quarterly: { periods: [], values: {} }, annual: { periods: [], values: {} } });
  });
});
