import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import { METRIC_LABELS } from '@/src/contract/ids';
import type { CardData, Period, PointFlag } from '@/src/contract/types';
import { ChangeBadge } from './ChangeBadge';
import { seriesColor } from './seriesStyle';

export const FLAG_TEXT: Record<PointFlag, string> = {
  derived: 'Calculated from year-to-date figures',
  splitAdjusted: 'Adjusted for stock split',
  possibleSplit: 'Possible unadjusted stock split',
};

/** Recharts fills in `active` and `label` (the period key); the rest is passed by the chart. */
export function ChartTooltip({ active, label, card, periods, currency }: {
  active?: boolean; label?: string | number; card: CardData; periods: Period[]; currency: string;
}): JSX.Element | null {
  const index = periods.findIndex((p) => p.key === label);
  if (!active || index < 0) return null;
  const period = periods[index];
  const flags = new Set(card.series.flatMap((s) => s.points[index].flags ?? []));

  return (
    <div className="rounded-sm border border-panel-border bg-panel px-3 py-2 text-xs shadow-lg">
      <div className="mb-1.5 flex gap-2">
        <span className="font-semibold">{period.label}</span>
        <span className="text-muted">{period.calendarLabel}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        {card.series.map((s, i) => {
          const point = s.points[index];
          return (
            <div key={s.metric}>
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-0.5 w-3" style={{ background: seriesColor(i) }} />
                <span className="text-muted">{METRIC_LABELS[s.metric]}</span>
                <span className="ms-auto ps-3 font-semibold">{formatValue(point.value, s.unit, currency)}</span>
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
        <div key={flag} className={`mt-1.5 ${flag === 'possibleSplit' ? 'text-warn' : 'text-muted'}`}>{FLAG_TEXT[flag]}</div>
      ))}
    </div>
  );
}
