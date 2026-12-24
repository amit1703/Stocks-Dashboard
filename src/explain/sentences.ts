import { formatValue } from '@/src/contract/format';
import { METRIC_LABELS, type MetricId } from '@/src/contract/ids';
import type { Period, Series } from '@/src/contract/types';

type View = 'quarterly' | 'annual';

const STREAK = 8;
const FLAT = { pct: 0.005, pp: 0.001 }; // a smaller change reads as flat
const PLURAL: MetricId[] = ['sharesDiluted', 'cashAndInvestments', 'shortTermInvestments'];

function changeClause(change: number | null, changeUnit: 'pct' | 'pp', since: string): string | null {
  if (change === null) return null;
  const size = Math.abs(change);
  if (size < FLAT[changeUnit]) return `flat from ${since}`;
  const amount = (size * 100).toFixed(1) + (changeUnit === 'pp' ? ' points' : '%');
  return `${change > 0 ? 'up' : 'down'} ${amount} from ${since}`;
}

export function lastReportedIndex(series: Series): number {
  return series.points.findLastIndex((p) => p.value !== null);
}

/** Index of the period `steps` before `from`, or -1 when it is absent. Array position alone would hide a gap. */
export function indexBefore(periods: Period[], from: number, steps: number): number {
  const position = (p: Period) => p.fiscalYear * (p.fiscalQuarter ? 4 : 1) + (p.fiscalQuarter ?? 0);
  return periods.findIndex((p) => position(p) === position(periods[from]) - steps);
}

/** One or a few sentences about the latest reported period, or null when the series has no value. */
export function describeSeries(series: Series, periods: Period[], view: View, currency: string): string | null {
  const last = lastReportedIndex(series);
  if (last < 0) return null;
  const { metric, unit, changeUnit, points } = series;
  const { value, yoy, qoq } = points[last];
  const label = METRIC_LABELS[metric];
  const periodLabel = periods[last].label;
  const shown = formatValue(value, unit, currency);

  // A multiple uses today's price, so it does not belong to the period the way revenue does.
  if (unit === 'ratio') {
    const basis = view === 'quarterly' ? `, using the four quarters through ${periodLabel}` : '';
    return `${label} is ${shown} at the current share price${basis}.`;
  }

  const plural = PLURAL.includes(metric);
  const negative = (metric === 'netIncome' || metric === 'freeCashFlow') && value! < 0;
  const verb = plural ? 'were' : 'was';
  const subject = `${label} ${verb} ${negative ? 'negative at ' : ''}${shown} in ${periodLabel}`;

  const yearSteps = view === 'annual' ? 1 : 4;
  if (points.slice(Math.max(0, last - yearSteps + 1), last + 1).some((p) => p.flags?.includes('possibleSplit'))) {
    return `${subject}. A recent jump of more than 40% may be a stock split that is not adjusted for here, so the changes are left out.`;
  }

  const changes = [
    changeClause(yoy, changeUnit, view === 'annual' ? 'the previous year' : 'a year ago'),
    view === 'annual' ? null : changeClause(qoq, changeUnit, 'last quarter'),
  ].filter((clause) => clause !== null);
  const sentences = [`${[subject, changes.join(' and ')].filter(Boolean).join(', ')}.`];

  // From a zero or negative base there is no percentage, so state the value itself.
  const valueBefore = (steps: number) => points[indexBefore(periods, last, steps)]?.value ?? null;
  const yearAgo = valueBefore(yearSteps);
  const lastQuarter = valueBefore(1);
  const pronoun = plural ? 'they were' : 'it was';
  if (yoy === null && yearAgo !== null && yearAgo <= 0) {
    sentences.push(`A year earlier ${pronoun} ${formatValue(yearAgo, unit, currency)}.`);
  }
  if (view === 'quarterly' && qoq === null && lastQuarter !== null && lastQuarter <= 0) {
    sentences.push(`Last quarter ${pronoun} ${formatValue(lastQuarter, unit, currency)}.`);
  }

  const recent = Array.from({ length: STREAK }, (_, i) => points[indexBefore(periods, last, i)])
    .filter((p) => p && p.yoy !== null && !p.flags?.includes('possibleSplit'));
  if (view === 'quarterly' && unit !== 'percent' && recent.length === STREAK) {
    const grew = recent.filter((p) => p.yoy! >= FLAT[changeUnit]).length;
    sentences.push(`${plural ? 'They have' : 'It has'} grown year over year in ${grew} of the last ${STREAK} quarters.`);
  }
  return sentences.join(' ');
}

/** Compares the latest year-over-year revenue growth with that of the period before it. */
export function describePace(latest: number | null, previous: number | null): string | null {
  if (latest === null || previous === null) return null;
  const difference = latest - previous;
  if (Math.abs(difference) <= 0.01) return latest < 0 ? 'The decline is steady.' : 'Growth is steady.';
  if (latest < 0) {
    if (previous >= 0) return 'Revenue has started to shrink.';
    return difference > 0 ? 'The decline is easing.' : 'The decline is getting steeper.';
  }
  if (previous < 0) return 'Revenue is growing again.';
  return difference > 0 ? 'Growth is speeding up.' : 'Growth is slowing down.';
}
