'use client';

import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import type { CardData, Period } from '@/src/contract/types';
import { calendarLabel, metricLabel, periodLabel } from '@/src/i18n/labels';
import { dirOf } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { ChangeBadge } from './ChangeBadge';
import { seriesColor } from './seriesStyle';

/** Recharts fills in `active` and `label` (the period key); the rest is passed by the chart. */
export function ChartTooltip({ active, label, card, periods, currency }: {
  active?: boolean; label?: string | number; card: CardData; periods: Period[]; currency: string;
}): JSX.Element | null {
  const lang = useLang();
  const t = useMessages();
  const index = periods.findIndex((p) => p.key === label);
  if (!active || index < 0) return null;
  const period = periods[index];
  const flags = new Set(card.series.flatMap((s) => s.points[index].flags ?? []));

  return (
    // The chart around it always runs left to right.
    <div dir={dirOf(lang)} className="rounded-2xl border border-panel-border bg-panel px-4 py-3 text-xs shadow-lg">
      <div className="mb-1.5 flex gap-2">
        <span className="font-semibold">{periodLabel(period.label, lang)}</span>
        <span className="text-muted">{calendarLabel(period.calendarLabel, lang)}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        {card.series.map((s, i) => {
          const point = s.points[index];
          return (
            <div key={s.metric}>
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-0.5 w-3" style={{ background: seriesColor(i) }} />
                <span className="text-muted">{metricLabel(s.metric, lang)}</span>
                <span className="ms-auto ps-3 font-semibold"><Ltr>{formatValue(point.value, s.unit, currency)}</Ltr></span>
              </div>
              <div className="flex gap-3 ps-[18px]">
                {period.fiscalQuarter !== null && <ChangeBadge label="QoQ" change={point.qoq} changeUnit={s.changeUnit} />}
                <ChangeBadge label="YoY" change={point.yoy} changeUnit={s.changeUnit} />
              </div>
            </div>
          );
        })}
      </div>
      {[...flags].map((flag) => (
        <div key={flag} className={`mt-1.5 ${flag === 'possibleSplit' ? 'text-warn' : 'text-muted'}`}>{t.flags[flag]}</div>
      ))}
    </div>
  );
}
