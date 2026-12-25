'use client';

import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import type { CardData, Period } from '@/src/contract/types';
import { calendarLabel, metricLabel, periodLabel } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { Change } from './Change';

/** Every number behind a chart, newest first. */
export function FiguresTable({ card, periods, count, currency }: {
  card: CardData; periods: Period[]; count: number; currency: string;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const isAnnual = periods.at(-1)?.fiscalQuarter === null;
  const changes = isAnnual ? (['yoy'] as const) : (['qoq', 'yoy'] as const);
  const first = Math.max(0, periods.length - count);
  const newestFirst = periods.slice(first).map((period, i) => ({ period, index: first + i })).reverse();
  // Figures line up on their right side in both directions, so that their sizes can be compared.
  const cell = 'whitespace-nowrap py-2.5 ps-6 text-right';

  return (
    <div className="overflow-x-auto" tabIndex={0} role="group" aria-label={t.allFigures}>
      <table className="w-full text-sm">
        <thead className="border-b border-panel-border text-muted">
          <tr>
            <th scope="col" className="py-2 text-start font-medium">{t.period}</th>
            {card.series.flatMap((s) => [
              <th key={s.metric} scope="col" className={`${cell} font-medium`}>{metricLabel(s.metric, lang)}</th>,
              ...changes.map((c) => (
                <th key={`${s.metric}-${c}`} scope="col" className={`${cell} font-normal`}>{t.changes[c]}</th>
              )),
            ])}
          </tr>
        </thead>
        <tbody className="divide-y divide-panel-border">
          {newestFirst.map(({ period, index }) => (
            <tr key={period.key}>
              <th scope="row" title={calendarLabel(period.calendarLabel, lang)} className="whitespace-nowrap py-2 text-start font-normal">{periodLabel(period.label, lang)}</th>
              {card.series.flatMap((s) => [
                <td key={s.metric} className={`${cell} font-medium`}><Ltr>{formatValue(s.points[index].value, s.unit, currency)}</Ltr></td>,
                ...changes.map((c) => (
                  <td key={`${s.metric}-${c}`} className={`${cell} text-muted`}><Change change={s.points[index][c]} changeUnit={s.changeUnit} /></td>
                )),
              ])}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
