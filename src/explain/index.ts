import type { CardData, CompanyPageData, Period, Series } from '@/src/contract/types';
import { loadCardContent } from './content';
import { describePace, describeSeries, lastReportedIndex } from './sentences';

export interface Explanation {
  what: string;
  thisPeriod: string | null;
  periodHeading?: 'This quarter' | 'This year';
  learnMore: { heading: string; body: string }[];
  typeNote: string | null;
}

// The series the sentence is about. A loss leaves no P/E, so valuation moves on to P/S and then P/FCF.
function describedSeries(card: CardData): Series | undefined {
  const { primaryMetric } = loadCardContent(card.id);
  const primary = card.series.find((s) => s.metric === primaryMetric);
  if (card.id !== 'valuation' || (primary && lastReportedIndex(primary) >= 0)) return primary;
  return card.series.find((s) => lastReportedIndex(s) >= 0);
}

function paceOf(card: CardData, series: Series): string | null {
  if (card.id !== 'revenue' && card.id !== 'revenueGrowth') return null;
  const last = lastReportedIndex(series);
  const growth = (i: number) => {
    const point = series.points[i];
    return (series.metric === 'revenueGrowthYoY' ? point?.value : point?.yoy) ?? null;
  };
  return describePace(growth(last), growth(last - 1));
}

function describeCard(card: CardData, periods: Period[], currency: string, view: 'quarterly' | 'annual'): string | null {
  const series = describedSeries(card);
  if (!series || card.status === 'notReported' || card.status === 'unavailable') return null;
  const text = describeSeries(series, periods, view, currency);
  return text && [text, paceOf(card, series)].filter(Boolean).join(' ');
}

export function getExplanation(
  card: CardData, periods: Period[], company: CompanyPageData['company'], view: 'quarterly' | 'annual',
): Explanation {
  const { what, learnMore, typeNotes } = loadCardContent(card.id);
  return {
    what,
    thisPeriod: describeCard(card, periods, company.currency, view),
    periodHeading: view === 'annual' ? 'This year' : 'This quarter',
    learnMore: [
      { heading: 'What it is', body: learnMore.definition },
      { heading: 'How it is calculated', body: learnMore.calculation },
      { heading: 'Why it matters', body: learnMore.whyItMatters },
      { heading: 'What to watch for', body: learnMore.watchFor },
    ],
    typeNote: typeNotes?.[company.companyType] ?? null,
  };
}
