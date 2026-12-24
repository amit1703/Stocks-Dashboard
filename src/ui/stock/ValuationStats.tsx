import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import { METRIC_LABELS } from '@/src/contract/ids';
import type { CardData, CompanyPageData } from '@/src/contract/types';

/** Valuation exists only at the current price, so it is three numbers and not a chart. */
export function ValuationStats({ card, price }: { card: CardData; price: CompanyPageData['price'] }): JSX.Element {
  return (
    <div className="space-y-5 py-4">
      <dl className="grid grid-cols-3 divide-x divide-panel-border">
        {card.series.map((s) => (
          <div key={s.metric} data-testid={`stat-${s.metric}`} className="px-4 first:ps-0 sm:px-8">
            <dt className="text-sm text-muted">{METRIC_LABELS[s.metric]}</dt>
            <dd className="text-3xl font-semibold [font-variant-numeric:proportional-nums] sm:text-5xl">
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
