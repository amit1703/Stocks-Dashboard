import type { JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { METRIC_LABELS } from '@/src/contract/ids';
import type { CardData, Period } from '@/src/contract/types';

/** Every number behind a chart, newest first. */
export function FiguresTable({ card, periods, count, currency }: {
  card: CardData; periods: Period[]; count: number; currency: string;
}): JSX.Element {
  const isAnnual = periods.at(-1)?.fiscalQuarter === null;
  const changes = isAnnual ? (['yoy'] as const) : (['qoq', 'yoy'] as const);
  const first = Math.max(0, periods.length - count);
  const newestFirst = periods.slice(first).map((period, i) => ({ period, index: first + i })).reverse();
  const cell = 'whitespace-nowrap py-2 ps-6 text-end';

  return (
    <div className="overflow-x-auto" tabIndex={0} role="group" aria-label="All figures">
      <table className="w-full text-sm">
        <thead className="border-b border-rule text-muted">
          <tr>
            <th scope="col" className="py-2 text-start font-medium">Period</th>
            {card.series.flatMap((s) => [
              <th key={s.metric} scope="col" className={`${cell} font-medium`}>{METRIC_LABELS[s.metric]}</th>,
              ...changes.map((c) => (
                <th key={`${s.metric}-${c}`} scope="col" className={`${cell} font-normal`}>{c === 'qoq' ? 'QoQ' : 'YoY'}</th>
              )),
            ])}
          </tr>
        </thead>
        <tbody className="divide-y divide-panel-border">
          {newestFirst.map(({ period, index }) => (
            <tr key={period.key}>
              <th scope="row" title={period.calendarLabel} className="whitespace-nowrap py-2 text-start font-normal">{period.label}</th>
              {card.series.flatMap((s) => [
                <td key={s.metric} className={`${cell} font-medium`}>{formatValue(s.points[index].value, s.unit, currency)}</td>,
                ...changes.map((c) => (
                  <td key={`${s.metric}-${c}`} className={`${cell} text-muted`}>{formatChange(s.points[index][c], s.changeUnit)}</td>
                )),
              ])}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
