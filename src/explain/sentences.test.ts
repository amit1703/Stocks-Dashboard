import { METRIC_UNITS, type CardId, type MetricId } from '@/src/contract/ids';
import type { CardData, Period, Series } from '@/src/contract/types';
import { describeCashAgainstDebt, describeInventoryAgainstRevenue, describeMove, describePace, describeStreak } from './sentences';

type Row = [value: number | null, yoy?: number | null, qoq?: number | null];

// Consecutive fiscal quarters, oldest first, the last one being `quarter` of `year`.
function quarters(count: number, year: number, quarter: number): Period[] {
  return Array.from({ length: count }, (_, i) => {
    const n = year * 4 + quarter - 1 - (count - 1 - i);
    const fiscalYear = Math.floor(n / 4);
    const fiscalQuarter = ((n % 4) + 1) as 1 | 2 | 3 | 4;
    return { key: `FY${fiscalYear}-Q${fiscalQuarter}`, fiscalYear, fiscalQuarter,
      label: `Q${fiscalQuarter} FY${fiscalYear % 100}`, start: '', end: '', calendarLabel: '' };
  });
}

function years(count: number, last: number): Period[] {
  return Array.from({ length: count }, (_, i) => {
    const fiscalYear = last - (count - 1 - i);
    return { key: `FY${fiscalYear}`, fiscalYear, fiscalQuarter: null, label: `FY${fiscalYear % 100}`,
      start: '', end: '', calendarLabel: '' };
  });
}

// `rows` are the last periods; everything before them is missing.
function series(metric: MetricId, periods: Period[], rows: Row[]): Series {
  const unit = METRIC_UNITS[metric];
  const offset = periods.length - rows.length;
  return { metric, unit, changeUnit: unit === 'percent' ? 'pp' : 'pct', points: periods.map((p, i) => {
    const [value, yoy = null, qoq = null] = rows[i - offset] ?? [null];
    return { period: p.key, value, yoy, qoq, source: 'sample' };
  }) };
}

const q8 = quarters(8, 2027, 3);
const grown = (yoys: number[], last: Row): Row[] => [...yoys.map((y): Row => [100e9, y, 0.1]), last];

describe('describeMove', () => {
  const move = (metric: MetricId, rows: Row[], view: 'quarterly' | 'annual' = 'quarterly', periods = view === 'annual' ? years(5, 2026) : q8) =>
    describeMove(series(metric, periods, rows), periods, view);

  test('compares with a year ago and with last quarter, without figures', () => {
    expect(move('revenue', [[1e9, 1.032, 0.204]])).toBe('Revenue rose from a year ago and from last quarter.');
    expect(move('grossMargin', [[0.734, 0.014, -0.002]])).toBe('Gross margin rose from a year ago and barely changed from last quarter.');
    expect(move('netMargin', [[0.028, 0.008, -0.002]])).toBe('Net margin rose from a year ago and barely changed from last quarter.');
    expect(move('sharesDiluted', [[3e8, -0.012, 0.0004]])).toBe('Diluted shares fell from a year ago and barely changed from last quarter.');
    expect(move('revenue', [[1e9, 0.0049, 0.1]])).toBe('Revenue barely changed from a year ago, but rose from last quarter.');
  });

  test('drops the comparison that is missing, and is null when both are', () => {
    expect(move('revenue', [[1e9, null, 0.12]])).toBe('Revenue rose from last quarter.');
    expect(move('revenue', [[1e9, -0.1, null]])).toBe('Revenue fell from a year ago.');
    expect(move('revenue', [[1e9]])).toBeNull();
    expect(move('revenue', [])).toBeNull();
  });

  test('uses the latest quarter that has a value', () => {
    expect(move('revenue', [[2e9, -0.5, -0.1], [null]])).toBe('Revenue fell from a year ago and from last quarter.');
  });

  test('says that a company loses money or burns cash, and whether more than before', () => {
    expect(move('netIncome', [[-1e9], [0], [0], [0], [-3e9]])).toBe('The company is losing money, more than a year ago.');
    expect(move('netIncome', [[-3e9], [0], [0], [0], [-1e9]])).toBe('The company is losing money, less than a year ago.');
    expect(move('netIncome', [[3e9], [0], [0], [0], [-1e9, -1.3]])).toBe('The company is losing money.');
    expect(move('freeCashFlow', [[-3e9], [-1e9]], 'annual')).toBe('The company is spending more cash than it makes, and the gap is smaller than the previous year.');
  });

  test('says that a loss turned into a profit', () => {
    expect(move('netIncome', [[-2e9], [1e9]], 'annual')).toBe('The company makes a profit, after a loss the previous year.');
  });

  test('finds the year-ago value by its quarter when a quarter is absent', () => {
    const gap = quarters(6, 2027, 3).filter((p) => p.key !== 'FY2027-Q1');
    expect(move('netIncome', [[-5e9], [-3e9], [-9e9], [-9e9], [-4e9]], 'quarterly', gap)).toBe('The company is losing money, more than a year ago.');
  });

  test('does not describe a change that a possible stock split distorts', () => {
    const shares = series('sharesDiluted', q8, [[1e9, 9, 9], [1e9, 9, 0.01]]);
    shares.points[6].flags = ['possibleSplit'];
    expect(describeMove(shares, q8, 'quarterly')).toMatch(/^A recent jump of more than 40% may be a stock split/);
  });
});

describe('describeStreak', () => {
  const streak = (rows: Row[], periods = q8, metric: MetricId = 'revenue') => describeStreak(series(metric, periods, rows), periods, 'quarterly');

  test('counts the quarters that grew, a flat one not among them', () => {
    expect(streak(grown([1, 1, 1, 1, 1, 1, 0.71], [1e9, 1.032]))).toBe('It has grown year over year in 8 of the last 8 quarters.');
    expect(streak(grown([0.004, -0.1, 0.1, 0.1, 0.1, 0.1, 0.1], [1e9, 0.1]))).toMatch(/in 6 of the last 8 quarters\.$/);
    expect(streak(grown([1, 1, 1, 1, 1, 1, 1], [1e9, 1]), q8, 'sharesDiluted')).toMatch(/^They have grown/);
  });

  test('claims nothing over absent quarters or for percentages', () => {
    const gap = quarters(9, 2027, 3).filter((p) => p.key !== 'FY2027-Q1');
    expect(streak(grown([1, 1, 1, 1, 1, 1, 1], [1e9, 1]), gap)).toBeNull();
    expect(streak(grown([1, 1, 1, 1, 1, 1, 1], [0.7, 1]), q8, 'grossMargin')).toBeNull();
  });
});

describe('sentences that compare two series', () => {
  const card = (id: CardId, values: [MetricId, number | null][]): CardData =>
    ({ id, status: 'ok', sourceLabel: '', series: values.map(([metric, value]) => series(metric, q8, [[value]])) });

  test.each([
    [50, 30, 'The company has more cash than debt.'], [30, 50, 'The company has more debt than cash.'],
    [50, 49, 'The company has about as much cash as debt.'], [50, null, null],
  ])('cash %s against debt %s', (cash, debt, text) => {
    expect(describeCashAgainstDebt(card('cashDebt', [['cashAndInvestments', cash], ['totalDebt', debt]]))).toBe(text);
  });

  test.each([
    [1, 0.5, 'Inventory is growing faster than revenue.'], [0.2, 0.5, 'Inventory is growing more slowly than revenue.'],
    [1.008, 1.032, 'Inventory and revenue are growing at about the same pace.'], [0.5, 0.505, 'Inventory and revenue are growing at about the same pace.'], [-0.1, 0.5, null], [0.1, -0.2, null], [null, 0.5, null],
  ])('inventory growth %s against revenue growth %s', (inventory, revenue, text) => {
    expect(describeInventoryAgainstRevenue(card('inventory', [['inventoryGrowthYoY', inventory], ['revenueGrowthYoY', revenue]]))).toBe(text);
  });
});

test.each([
  [0.3, 0.2, 'Growth is speeding up.'], [0.2, 0.3, 'Growth is slowing down.'], [0.2, 0.205, 'Growth is almost unchanged.'],
  [1.032, 1.059, 'Growth is almost unchanged.'], [0.18, 0.21, 'Growth is slowing down.'],
  [-0.1, -0.2, 'The decline is easing.'], [-0.2, -0.1, 'The decline is getting steeper.'], [-0.2, -0.205, 'The decline is almost unchanged.'],
  [0.1, -0.1, 'Revenue is growing again.'], [-0.1, 0.1, 'Revenue has started to shrink.'], [0.1, null, null],
])('pace of growth %s after %s: %s', (latest, previous, text) => {
  expect(describePace(latest, previous)).toBe(text);
});
