'use client';

import type { JSX } from 'react';
import type { MetricId } from '@/src/contract/ids';
import type { CardData, CompanyPageData } from '@/src/contract/types';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { visibleCount } from './chartData';
import { MetricChart, type ChartSize } from './MetricChart';
import { ValuationStats } from './ValuationStats';

// These stand in a card beside figures that do fit a bank, broker or lender. A whole card that does not fit is left out by the server.
const NOT_FOR_FINANCIALS: readonly MetricId[] = ['grossMargin', 'operatingMargin', 'pfcf'];

/**
 * The card without figures that cannot exist, which are not gaps to show: quarter-over-quarter growth between years,
 * and what does not fit a financial company.
 */
export const cardForView = (card: CardData, view: 'quarterly' | 'annual', { isFinancial }: CompanyPageData['company']): CardData => ({
  ...card,
  series: card.series.filter(({ metric }) => !(view === 'annual' && metric === 'revenueGrowthQoQ') && !(isFinancial && NOT_FOR_FINANCIALS.includes(metric))),
});

/** What a card draws: a chart, three valuation numbers, or the reason there is nothing to draw. */
export function CardChart({ card: wholeCard, page, view, range, size, legendValue }: {
  card: CardData; page: CompanyPageData; view: 'quarterly' | 'annual'; range: 20 | 12 | 4; size: ChartSize; legendValue?: (metric: MetricId) => boolean;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const card = cardForView(wholeCard, view, page.company);
  if (card.status === 'unavailable') {
    return <p className="py-10 text-muted">{card.note ? translateNote(card.note, lang) : t.notAvailable}</p>;
  }
  if (card.id === 'valuation') return <ValuationStats card={card} price={page.price} />;
  return (
    <MetricChart
      card={card} periods={page[view].periods} count={visibleCount(view, range)}
      currency={page.company.currency} size={size} legendValue={legendValue}
    />
  );
}
