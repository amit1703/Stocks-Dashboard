'use client';

import type { JSX } from 'react';
import type { MetricId } from '@/src/contract/ids';
import type { CardData, CompanyPageData } from '@/src/contract/types';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { visibleCount } from './chartData';
import { MetricChart, type ChartSize } from './MetricChart';
import { ValuationStats } from './ValuationStats';

/** Quarter-over-quarter growth does not exist between years, so it is not a gap to show. */
export const cardForView = (card: CardData, view: 'quarterly' | 'annual'): CardData => (view === 'annual'
  ? { ...card, series: card.series.filter((s) => s.metric !== 'revenueGrowthQoQ') }
  : card);

/** What a card draws: a chart, three valuation numbers, or the reason there is nothing to draw. */
export function CardChart({ card, page, view, range, size, legendValue }: {
  card: CardData; page: CompanyPageData; view: 'quarterly' | 'annual'; range: 20 | 12 | 4; size: ChartSize; legendValue?: (metric: MetricId) => boolean;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  if (card.status === 'unavailable') {
    return <p className="py-10 text-muted">{card.note ? translateNote(card.note, lang) : t.notAvailable}</p>;
  }
  if (card.id === 'valuation') return <ValuationStats card={card} price={page.price} />;
  return (
    <MetricChart
      card={cardForView(card, view)} periods={page[view].periods} count={visibleCount(view, range)}
      currency={page.company.currency} size={size} legendValue={legendValue}
    />
  );
}
