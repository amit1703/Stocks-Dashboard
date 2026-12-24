import type { CardId } from '@/src/contract/ids';
import type { CardData, CompanyPageData, Period, Series } from '@/src/contract/types';
import { loadCardContent } from './content';
import { describePace, describeSeries, indexBefore, lastReportedIndex } from './sentences';

export interface Explanation {
  what: string;
  thisPeriod: string | null;
  periodHeading?: 'This quarter' | 'This year';
  learnMore: { heading: string; body: string }[];
  typeNote: string | null;
}

// Cards whose series answer the same question, so the next one can stand in for a missing first one:
// a loss leaves no P/E, and some companies report no gross profit.
const FALLBACK_CARDS: CardId[] = ['valuation', 'margins'];

function describedSeries(card: CardData): Series | undefined {
  const { primaryMetric } = loadCardContent(card.id);
  const primary = card.series.find((s) => s.metric === primaryMetric);
  if (!FALLBACK_CARDS.includes(card.id) || (primary && lastReportedIndex(primary) >= 0)) return primary;
  return card.series.find((s) => lastReportedIndex(s) >= 0);
}

function paceOf(card: CardData, series: Series, periods: Period[]): string | null {
  if (card.id !== 'revenue' && card.id !== 'revenueGrowth') return null;
  const last = lastReportedIndex(series);
  const growth = (i: number) => {
    const point = series.points[i];
    return (series.metric === 'revenueGrowthYoY' ? point?.value : point?.yoy) ?? null;
  };
  return describePace(growth(last), growth(indexBefore(periods, last, 1)));
}

function describeCard(card: CardData, periods: Period[], currency: string, view: 'quarterly' | 'annual'): string | null {
  const series = describedSeries(card);
  if (!series || card.status === 'notReported' || card.status === 'unavailable') return null;
  const text = describeSeries(series, periods, view, currency);
  return text && [text, paceOf(card, series, periods)].filter(Boolean).join(' ');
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
