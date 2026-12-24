'use client';

import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import type { CardData, Period } from '@/src/contract/types';
import { lastReportedIndex } from '@/src/explain/sentences';
import { metricLabel } from '@/src/i18n/labels';
import { useLang } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { ChangeBadge } from './ChangeBadge';
import { seriesColor } from './seriesStyle';

/** The last reported number of every series. The first series is the one the card is about, so it is larger. */
export function LatestFigures({ card, periods, currency }: {
  card: CardData; periods: Period[]; currency: string;
}): JSX.Element {
  const lang = useLang();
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
              <span>{metricLabel(s.metric, lang)}, <Ltr>{period.label}</Ltr></span>
            </dt>
            <dd className="flex flex-wrap items-baseline gap-x-4">
              <span className={`font-semibold [font-variant-numeric:proportional-nums] ${i === 0 ? 'basis-full text-4xl' : 'text-xl'}`}>
                <Ltr>{formatValue(value, s.unit, currency)}</Ltr>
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
