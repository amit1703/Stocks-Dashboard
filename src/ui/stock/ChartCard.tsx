import type { JSX } from 'react';
import { CARD_DEFS } from '@/src/contract/ids';
import type { CardData, CompanyPageData } from '@/src/contract/types';
import { getExplanation } from '@/src/explain';
import { ExplanationBlock } from '@/src/ui/explain/ExplanationBlock';
import { visibleCount } from './chartData';
import { MetricChart } from './MetricChart';
import { ValuationStats } from './ValuationStats';

export function ChartCard({ card, page, view, range }: {
  card: CardData; page: CompanyPageData; view: 'quarterly' | 'annual'; range: 20 | 12 | 4;
}): JSX.Element {
  const { periods } = page[view];

  const body = () => {
    if (card.status === 'unavailable') {
      return (
        <div className="flex h-[240px] items-center justify-center px-6 text-center text-sm text-muted">
          {card.note ?? 'Not available for this company.'}
        </div>
      );
    }
    if (card.id === 'valuation') return <ValuationStats card={card} price={page.price} />;
    // Quarter-over-quarter growth does not exist between years, so it is not a gap to show.
    const chartCard = view === 'annual'
      ? { ...card, series: card.series.filter((s) => s.metric !== 'revenueGrowthQoQ') }
      : card;
    return <MetricChart card={chartCard} periods={periods} count={visibleCount(view, range)} currency={page.company.currency} />;
  };

  return (
    <section data-testid={`card-${card.id}`} className="flex min-w-0 flex-col gap-3 rounded-lg border border-panel-border bg-panel p-4">
      <h2 className="text-base font-semibold">{CARD_DEFS[card.id].title}</h2>
      {card.status === 'partial' && card.note && <p className="text-xs text-warn">{card.note}</p>}
      {body()}
      <p className="text-xs text-muted">Source: {card.sourceLabel}</p>
      <ExplanationBlock explanation={getExplanation(card, periods, page.company, view)} />
    </section>
  );
}
