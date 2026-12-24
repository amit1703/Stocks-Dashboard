import type { Unit } from './ids';

const MISSING = '—';
const SCALES: [number, string][] = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];

// toPrecision removes binary noise such as 73.44999999999999 before rounding.
function round(value: number, digits: number): string {
  return Number(value.toPrecision(12)).toFixed(digits);
}

// `abs` is never negative. Rounding up to 1000 moves to the next scale: 999.96M is 1.0B.
function compact(abs: number, digits: number): string {
  for (const [i, [size, suffix]] of SCALES.entries()) {
    if (abs < size) continue;
    const text = round(abs / size, digits);
    if (Number(text) >= 1000 && i > 0) return round(1, digits) + SCALES[i - 1][1];
    return text + suffix;
  }
  return Number(round(abs, digits)).toString();
}

function withCurrency(value: number, text: string, currency?: string): string {
  const symbol = currency === 'USD' ? '$' : currency ? `${currency} ` : '';
  const isZero = !/[1-9]/.test(text);
  return `${value < 0 && !isZero ? '-' : ''}${symbol}${text}`;
}

export function formatValue(value: number | null, unit: Unit, currency?: string): string {
  if (value === null) return MISSING;
  const abs = Math.abs(value);
  switch (unit) {
    case 'currency': return withCurrency(value, compact(abs, 1), currency);
    case 'perShare': return withCurrency(value, round(abs, 2), currency);
    case 'shares': return withCurrency(value, compact(abs, 2));
    case 'percent': return `${withCurrency(value, round(abs * 100, 1))}%`;
    case 'ratio': return `${withCurrency(value, round(abs, 1))}x`;
  }
}

export function formatChange(change: number | null, changeUnit: 'pct' | 'pp'): string {
  if (change === null) return MISSING;
  const text = round(Math.abs(change) * 100, 1);
  const sign = Number(text) === 0 ? '' : change > 0 ? '+' : '-';
  return `${sign}${text}${changeUnit === 'pp' ? ' pp' : '%'}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * 'Aug–Oct 2026' for the ISO dates of a fiscal period. Companies on a 52/53-week calendar start and
 * end up to a week away from a month boundary, so each date is moved a week into the period first.
 */
export function formatCalendarLabel(start: string, end: string): string {
  const from = new Date(Date.parse(start) + WEEK_MS);
  const to = new Date(Date.parse(end) - WEEK_MS);
  const [fromMonth, toMonth] = [from, to].map((d) => MONTHS[d.getUTCMonth()]);
  const [fromYear, toYear] = [from, to].map((d) => d.getUTCFullYear());
  return fromYear === toYear
    ? `${fromMonth}–${toMonth} ${toYear}`
    : `${fromMonth} ${fromYear}–${toMonth} ${toYear}`;
}
