import { METRIC_UNITS, type MetricId } from '@/src/contract/ids';
import type { Period, Series } from '@/src/contract/types';
import { describePace, describeSeries } from './sentences';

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

describe('describeSeries', () => {
  test('states value, both changes and the growth streak', () => {
    const rev = series('revenue', q8, grown([1, 1, 1, 1, 1, 1, 0.71], [115_844_000_000, 1.032, 0.204]));
    expect(describeSeries(rev, q8, 'quarterly', 'USD')).toBe(
      'Revenue was $115.8B in Q3 FY27, up 103.2% from a year ago and up 20.4% from last quarter. It has grown year over year in 8 of the last 8 quarters.');
  });

  test('counts only the quarters that grew', () => {
    const rev = series('revenue', q8, grown([0.1, -0.1, 0, 0.1, 0.1, 0.1, 0.1], [100e9, -0.2, 0.1]));
    expect(describeSeries(rev, q8, 'quarterly', 'USD')).toMatch(/It has grown year over year in 5 of the last 8 quarters\.$/);
  });

  test('uses points for percent metrics, and has no streak for them', () => {
    const gm = series('grossMargin', q8, grown([0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01], [0.734, -0.012, 0.0004]));
    expect(describeSeries(gm, q8, 'quarterly', 'USD')).toBe(
      'Gross margin was 73.4% in Q3 FY27, down 1.2 points from a year ago and flat from last quarter.');
  });

  test('calls a change under half a percent flat', () => {
    const rev = (yoy: number) => describeSeries(series('revenue', q8, [[1e9, yoy, null]]), q8, 'quarterly', 'USD');
    expect(rev(-0.0049)).toBe('Revenue was $1.0B in Q3 FY27, flat from a year ago.');
    expect(rev(-0.005)).toBe('Revenue was $1.0B in Q3 FY27, down 0.5% from a year ago.');
  });

  test('drops the clause of a missing change', () => {
    const q9 = quarters(9, 2026, 3);
    expect(describeSeries(series('revenue', q9, [[980_800_000, null, 0.12]]), q9, 'quarterly', 'USD'))
      .toBe('Revenue was $980.8M in Q3 FY26, up 12.0% from last quarter.');
    expect(describeSeries(series('revenue', q9, [[980_800_000]]), q9, 'quarterly', 'USD'))
      .toBe('Revenue was $980.8M in Q3 FY26.');
  });

  test('uses the latest quarter that has a value', () => {
    const rev = series('revenue', q8, [[2e9, 0.5, 0.1], [null]]);
    expect(describeSeries(rev, q8, 'quarterly', 'USD')).toMatch(/^Revenue was \$2\.0B in Q2 FY27, /);
  });

  test('is null when nothing was reported', () => {
    expect(describeSeries(series('revenue', q8, []), q8, 'quarterly', 'USD')).toBeNull();
  });

  test('says that a loss or cash burn is negative', () => {
    const fcf = series('freeCashFlow', q8, [[-1.2e9, -1.5, null]]);
    expect(describeSeries(fcf, q8, 'quarterly', 'USD')).toBe(
      'Free cash flow was negative at -$1.2B in Q3 FY27, down 150.0% from a year ago.');
  });

  test('gives the year-ago value when a percentage from a loss would be meaningless', () => {
    const net = series('netIncome', q8, [[-3e9], [-2e9], [-2e9], [-2e9], [-1e9]]);
    expect(describeSeries(net, q8, 'quarterly', 'USD')).toBe(
      'Net income was negative at -$1.0B in Q3 FY27. A year earlier it was -$3.0B. Last quarter it was -$2.0B.');
  });

  test('compares with the previous year in the annual view', () => {
    const y5 = years(5, 2026);
    expect(describeSeries(series('revenue', y5, [[1e9], [2e9, 1]]), y5, 'annual', 'USD'))
      .toBe('Revenue was $2.0B in FY26, up 100.0% from the previous year.');
    expect(describeSeries(series('netIncome', y5, [[-2e9], [1e9]]), y5, 'annual', 'USD'))
      .toBe('Net income was $1.0B in FY26. A year earlier it was -$2.0B.');
  });

  test('uses plural grammar for plural labels', () => {
    const shares = series('sharesDiluted', q8, grown([0.1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1], [342e6, 0.021, 0.006]));
    expect(describeSeries(shares, q8, 'quarterly', 'USD')).toBe(
      'Diluted shares were 342.00M in Q3 FY27, up 2.1% from a year ago and up 0.6% from last quarter. They have grown year over year in 8 of the last 8 quarters.');
  });

  test('ties a valuation multiple to the current price, not to the quarter', () => {
    expect(describeSeries(series('pe', q8, [[41.26]]), q8, 'quarterly', 'USD')).toBe(
      'P/E is 41.3x at the current share price, using the four quarters through Q3 FY27.');
    const y2 = years(2, 2026);
    expect(describeSeries(series('pe', y2, [[41.26]]), y2, 'annual', 'USD')).toBe('P/E is 41.3x at the current share price.');
  });

  test('finds the year-ago value by its quarter when a quarter is absent', () => {
    const gap = quarters(6, 2027, 3).filter((p) => p.key !== 'FY2027-Q1');
    const net = series('netIncome', gap, [[-5e9], [-3e9], [-2e9], [-2e9], [-1e9]]);
    expect(describeSeries(net, gap, 'quarterly', 'USD')).toMatch(/A year earlier it was -\$3\.0B\. Last/);
    const noYearAgo = quarters(6, 2027, 3).filter((p) => p.key !== 'FY2026-Q3');
    const net2 = series('netIncome', noYearAgo, [[-5e9], [-3e9], [-2e9], [-2e9], [-1e9]]);
    expect(describeSeries(net2, noYearAgo, 'quarterly', 'USD')).toBe('Net income was negative at -$1.0B in Q3 FY27. Last quarter it was -$2.0B.');
  });

  test('claims no streak over quarters that are absent', () => {
    const gap = quarters(9, 2027, 3).filter((p) => p.key !== 'FY2027-Q1');
    const rev = series('revenue', gap, grown([1, 1, 1, 1, 1, 1, 1], [1e9, 1, 0.1]));
    expect(describeSeries(rev, gap, 'quarterly', 'USD')).not.toMatch(/grown/);
  });

  test('does not count a flat quarter as growth', () => {
    const rev = series('revenue', q8, grown([0.004, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1], [1e9, 0.004, 0.1]));
    expect(describeSeries(rev, q8, 'quarterly', 'USD')).toMatch(/in 6 of the last 8 quarters\.$/);
  });

  test('leaves out changes that a possible stock split distorts', () => {
    const shares = series('sharesDiluted', q8, grown([0.1, 0.1, 0.1, 0.1, 0.1, 9, 9], [1e9, 9, 0.01]));
    shares.points[6].flags = ['possibleSplit'];
    expect(describeSeries(shares, q8, 'quarterly', 'USD')).toBe(
      'Diluted shares were 1.00B in Q3 FY27. A recent jump of more than 40% may be a stock split that is not adjusted for here, so the changes are left out.');
  });

  test('gives the last quarter value when only that quarter was a loss', () => {
    const net = series('netIncome', q8, [[1e9], [1e9], [1e9], [-5e8], [2e9, 1, null]]);
    expect(describeSeries(net, q8, 'quarterly', 'USD')).toBe(
      'Net income was $2.0B in Q3 FY27, up 100.0% from a year ago. Last quarter it was -$500.0M.');
  });
});

test.each([
  [0.3, 0.2, 'Growth is speeding up.'], [0.2, 0.3, 'Growth is slowing down.'], [0.2, 0.205, 'Growth is steady.'],
  [-0.1, -0.2, 'The decline is easing.'], [-0.2, -0.1, 'The decline is getting steeper.'], [-0.2, -0.205, 'The decline is steady.'],
  [0.1, -0.1, 'Revenue is growing again.'], [-0.1, 0.1, 'Revenue has started to shrink.'], [0.1, null, null],
])('pace of growth %s after %s: %s', (latest, previous, text) => {
  expect(describePace(latest, previous)).toBe(text);
});
