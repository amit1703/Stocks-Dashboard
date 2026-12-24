import { formatValue } from '@/src/contract/format';
import { METRIC_LABELS, type MetricId } from '@/src/contract/ids';
import type { Period, Series } from '@/src/contract/types';

type View = 'quarterly' | 'annual';

const STREAK = 8;
const PLURAL: MetricId[] = ['sharesDiluted', 'cashAndInvestments', 'shortTermInvestments'];

function changeClause(change: number | null, changeUnit: 'pct' | 'pp', since: string): string | null {
  if (change === null) return null;
  const size = Math.abs(change);
  if (size < (changeUnit === 'pp' ? 0.001 : 0.005)) return `flat from ${since}`;
  const amount = (size * 100).toFixed(1) + (changeUnit === 'pp' ? ' points' : '%');
  return `${change > 0 ? 'up' : 'down'} ${amount} from ${since}`;
}

export function lastReportedIndex(series: Series): number {
  return series.points.findLastIndex((p) => p.value !== null);
}

/** One or two sentences about the latest reported period, or null when the series has no value. */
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
  const changes = [
    changeClause(yoy, changeUnit, view === 'annual' ? 'the previous year' : 'a year ago'),
    view === 'annual' ? null : changeClause(qoq, changeUnit, 'last quarter'),
  ].filter((clause) => clause !== null);
  const verb = plural ? 'were' : 'was';
  const subject = `${label} ${verb} ${negative ? 'negative at ' : ''}${shown} in ${periodLabel}`;
  const sentences = [`${[subject, changes.join(' and ')].filter(Boolean).join(', ')}.`];

  // From a zero or negative base there is no percentage, so state the value itself.
  const yearAgo = points[last - (view === 'annual' ? 1 : 4)]?.value ?? null;
  if (yoy === null && yearAgo !== null && yearAgo <= 0) {
    sentences.push(`A year earlier ${plural ? 'they were' : 'it was'} ${formatValue(yearAgo, unit, currency)}.`);
  }

  const recent = points.slice(0, last + 1).slice(-STREAK).map((p) => p.yoy).filter((y) => y !== null);
  if (view === 'quarterly' && unit !== 'percent' && recent.length === STREAK) {
    const grew = recent.filter((y) => y > 0).length;
    sentences.push(`${plural ? 'They have' : 'It has'} grown year over year in ${grew} of the last ${STREAK} quarters.`);
  }
  return sentences.join(' ');
}

/** Compares the latest year-over-year growth with that of the period before it. */
export function describePace(latest: number | null, previous: number | null): string | null {
  if (latest === null || previous === null) return null;
  const difference = latest - previous;
  if (difference > 0.01) return 'Growth is speeding up.';
  if (difference < -0.01) return 'Growth is slowing down.';
  return 'Growth is steady.';
}
