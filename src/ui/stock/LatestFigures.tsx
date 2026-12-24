import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import { METRIC_LABELS } from '@/src/contract/ids';
import type { CardData, Period } from '@/src/contract/types';
import { lastReportedIndex } from '@/src/explain/sentences';
import { ChangeBadge } from './ChangeBadge';
import { seriesColor } from './seriesStyle';

/** The last reported number of every series. The first series is the one the card is about, so it is larger. */
export function LatestFigures({ card, periods, currency }: {
  card: CardData; periods: Period[]; currency: string;
}): JSX.Element {
  return (
    <dl className="space-y-3">
      {card.series.map((s, i) => {
        const index = lastReportedIndex(s);
        if (index < 0) return null;
        const { value, qoq, yoy } = s.points[index];
        const period = periods[index];
        return (
          <div key={s.metric} data-testid={`latest-${s.metric}`}>
            <dt className="flex items-center gap-2 text-sm text-muted">
              {card.series.length > 1 && (
                <span aria-hidden="true" className="h-0.5 w-3.5 shrink-0" style={{ background: seriesColor(i) }} />
              )}
              {METRIC_LABELS[s.metric]}, {period.label}
            </dt>
            <dd className="flex flex-wrap items-baseline gap-x-4">
              <span className={`font-semibold [font-variant-numeric:proportional-nums] ${i === 0 ? 'basis-full text-4xl' : 'text-xl'}`}>
                {formatValue(value, s.unit, currency)}
              </span>
              <span className="flex gap-3">
                {period.fiscalQuarter !== null && <ChangeBadge label="QoQ" change={qoq} changeUnit={s.changeUnit} />}
                <ChangeBadge label="YoY" change={yoy} changeUnit={s.changeUnit} />
              </span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
