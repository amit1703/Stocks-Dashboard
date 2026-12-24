import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import { METRIC_LABELS } from '@/src/contract/ids';
import type { CardData, CompanyPageData } from '@/src/contract/types';

/** Valuation exists only at the current price, so it is three numbers and not a chart. */
export function ValuationStats({ card, price }: { card: CardData; price: CompanyPageData['price'] }): JSX.Element {
  return (
    <div className="flex h-[240px] flex-col justify-center gap-4">
      <dl className="grid grid-cols-3 gap-3">
        {card.series.map((s) => (
          <div key={s.metric} data-testid={`stat-${s.metric}`} className="rounded-md border border-panel-border bg-bg p-3">
            <dt className="text-sm text-muted">{METRIC_LABELS[s.metric]}</dt>
            <dd className="text-2xl font-semibold [font-variant-numeric:proportional-nums]">
              {formatValue(s.points.at(-1)?.value ?? null, 'ratio')}
            </dd>
          </div>
        ))}
      </dl>
      {price && (
        <p className="text-sm text-muted">
          Trailing twelve months at {formatValue(price.value, 'perShare', price.currency)}
        </p>
      )}
    </div>
  );
}
