import { formatCalendarLabel, formatChange, formatValue } from './format';

describe('formatValue', () => {
  test('formats each unit', () => {
    expect(formatValue(115_844_000_000, 'currency', 'USD')).toBe('$115.8B');
    expect(formatValue(529_800_000, 'currency', 'USD')).toBe('$529.8M');
    expect(formatValue(-1_250_000, 'currency', 'USD')).toBe('-$1.3M');
    expect(formatValue(2_500_000_000, 'currency', 'TWD')).toBe('TWD 2.5B');
    expect(formatValue(0.7345, 'percent')).toBe('73.5%');
    expect(formatValue(1.3, 'perShare', 'USD')).toBe('$1.30');
    expect(formatValue(24_400_000_000, 'shares')).toBe('24.40B');
    expect(formatValue(41.26, 'ratio')).toBe('41.3x');
  });

  test('shows missing values as a dash, never as zero', () => {
    expect(formatValue(null, 'currency', 'USD')).toBe('—');
    expect(formatValue(0, 'currency', 'USD')).toBe('$0');
  });

  test('uses trillions, and moves up a scale when rounding reaches 1000', () => {
    expect(formatValue(1_134_000_000_000, 'currency', 'TWD')).toBe('TWD 1.1T');
    expect(formatValue(999_960_000, 'currency', 'USD')).toBe('$1.0B');
  });

  test('puts the minus sign before the currency', () => {
    expect(formatValue(-0.5, 'perShare', 'USD')).toBe('-$0.50');
    expect(formatValue(-2_500_000_000, 'currency', 'TWD')).toBe('-TWD 2.5B');
  });
});

describe('formatChange', () => {
  test('formats relative changes and percentage points', () => {
    expect(formatChange(0.1834, 'pct')).toBe('+18.3%');
    expect(formatChange(-0.021, 'pp')).toBe('-2.1 pp');
    expect(formatChange(null, 'pct')).toBe('—');
  });

  test('has no sign when the change rounds to zero', () => {
    expect(formatChange(-0.0001, 'pct')).toBe('0.0%');
    expect(formatChange(0.0001, 'pp')).toBe('0.0 pp');
  });
});

describe('formatCalendarLabel', () => {
  test.each([
    ['2026-07-27', '2026-10-25', 'Aug–Oct 2026'], // NVDA: starts in the last days of July
    ['2022-01-31', '2022-05-01', 'Feb–Apr 2022'], // NVDA: ends on the first day of May
    ['2026-07-01', '2026-09-30', 'Jul–Sep 2026'],
    ['2025-10-27', '2026-01-25', 'Nov 2025–Jan 2026'],
    ['2025-01-27', '2026-01-25', 'Feb 2025–Jan 2026'],
  ])('%s to %s is %s', (start, end, label) => {
    expect(formatCalendarLabel(start, end)).toBe(label);
  });
});
