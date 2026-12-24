import { formatValue } from '@/src/contract/format';
import type { Period, Series } from '@/src/contract/types';
import type { Lang } from '@/src/i18n/lang';
import { PHRASES, type Pace, type Since, type View } from './phrases';

const STREAK = 8;
const FLAT = { pct: 0.005, pp: 0.001 }; // a smaller change reads as flat
export function lastReportedIndex(series: Series): number {
  return series.points.findLastIndex((p) => p.value !== null);
}

/** Index of the period `steps` before `from`, or -1 when it is absent. Array position alone would hide a gap. */
export function indexBefore(periods: Period[], from: number, steps: number): number {
  const position = (p: Period) => p.fiscalYear * (p.fiscalQuarter ? 4 : 1) + (p.fiscalQuarter ?? 0);
  return periods.findIndex((p) => position(p) === position(periods[from]) - steps);
}

/** One or a few sentences about the latest reported period, or null when the series has no value. */
export function describeSeries(series: Series, periods: Period[], view: View, currency: string, lang: Lang = 'en'): string | null {
  return describeSeriesParts(series, periods, view, currency, lang)?.join(' ') ?? null;
}

/** The same sentences one by one. The first states the figure and how it changed. */
export function describeSeriesParts(series: Series, periods: Period[], view: View, currency: string, lang: Lang = 'en'): string[] | null {
  const last = lastReportedIndex(series);
  if (last < 0) return null;
  const phrases = PHRASES[lang];
  const { metric, unit, changeUnit, points } = series;
  const { value, yoy, qoq } = points[last];
  const periodLabel = periods[last].label;
  const format = (v: number | null) => formatValue(v, unit, currency);

  if (unit === 'ratio') return [phrases.multiple(metric, format(value), view === 'quarterly' ? periodLabel : null)];

  const isNegative = (metric === 'netIncome' || metric === 'freeCashFlow') && value! < 0;
  const subject = phrases.value(metric, format(value), periodLabel, view, isNegative);

  const yearSteps = view === 'annual' ? 1 : 4;
  if (points.slice(Math.max(0, last - yearSteps + 1), last + 1).some((p) => p.flags?.includes('possibleSplit'))) {
    return [`${subject}.`, phrases.possibleSplit];
  }

  const yearBefore: Since = view === 'annual' ? 'previousYear' : 'yearAgo';
  const changeClause = (change: number | null, since: Since): string | null => {
    if (change === null) return null;
    const size = Math.abs(change);
    const amount = size < FLAT[changeUnit] ? null : (size * 100).toFixed(1);
    return phrases.change(change > 0 ? 'up' : 'down', amount, changeUnit, since);
  };
  const changes = [
    changeClause(yoy, yearBefore),
    view === 'annual' ? null : changeClause(qoq, 'lastQuarter'),
  ].filter((clause) => clause !== null);
  const sentences = [`${[subject, phrases.joinChanges(changes)].filter(Boolean).join(', ')}.`];

  // From a zero or negative base there is no percentage, so state the value itself.
  const valueBefore = (steps: number) => points[indexBefore(periods, last, steps)]?.value ?? null;
  const yearAgo = valueBefore(yearSteps);
  const lastQuarter = valueBefore(1);
  if (yoy === null && yearAgo !== null && yearAgo <= 0) {
    sentences.push(phrases.earlier(metric, format(yearAgo), yearBefore));
  }
  if (view === 'quarterly' && qoq === null && lastQuarter !== null && lastQuarter <= 0) {
    sentences.push(phrases.earlier(metric, format(lastQuarter), 'lastQuarter'));
  }

  const recent = Array.from({ length: STREAK }, (_, i) => points[indexBefore(periods, last, i)])
    .filter((p) => p && p.yoy !== null && !p.flags?.includes('possibleSplit'));
  if (view === 'quarterly' && unit !== 'percent' && recent.length === STREAK) {
    sentences.push(phrases.streak(metric, recent.filter((p) => p.yoy! >= FLAT[changeUnit]).length));
  }
  return sentences;
}

function paceOf(latest: number, previous: number): Pace {
  const difference = latest - previous;
  if (Math.abs(difference) <= 0.01) return latest < 0 ? 'declineSteady' : 'steady';
  if (latest < 0) {
    if (previous >= 0) return 'startedToShrink';
    return difference > 0 ? 'declineEasing' : 'declineSteeper';
  }
  if (previous < 0) return 'growingAgain';
  return difference > 0 ? 'faster' : 'slower';
}

/** Compares the latest year-over-year revenue growth with that of the period before it. */
export function describePace(latest: number | null, previous: number | null, lang: Lang = 'en'): string | null {
  return latest === null || previous === null ? null : PHRASES[lang].pace[paceOf(latest, previous)];
}
