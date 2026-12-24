import type { CardId } from '@/src/contract/ids';
import type { CardData, CompanyPageData, Period, Series } from '@/src/contract/types';
import { isolateLatin } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';
import { loadCardContent } from './content';
import { PHRASES } from './phrases';
import { describePace, describeSeriesParts, indexBefore, lastReportedIndex } from './sentences';

export interface Explanation {
  what: string;
  thisPeriod: string | null;
  /** The first sentence of thisPeriod: the figure and how it changed. */
  headline: string | null;
  /** What thisPeriod says after its first sentence. */
  detail: string | null;
  periodHeading: string;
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

function paceOf(card: CardData, series: Series, periods: Period[], lang: Lang): string | null {
  if (card.id !== 'revenue' && card.id !== 'revenueGrowth') return null;
  const last = lastReportedIndex(series);
  const growth = (i: number) => {
    const point = series.points[i];
    return (series.metric === 'revenueGrowthYoY' ? point?.value : point?.yoy) ?? null;
  };
  return describePace(growth(last), growth(indexBefore(periods, last, 1)), lang);
}

function describeCard(
  card: CardData, periods: Period[], currency: string, view: 'quarterly' | 'annual', lang: Lang,
): string[] | null {
  const series = describedSeries(card);
  if (!series || card.status === 'notReported' || card.status === 'unavailable') return null;
  const sentences = describeSeriesParts(series, periods, view, currency, lang);
  const pace = sentences && paceOf(card, series, periods, lang);
  return sentences && (pace ? [...sentences, pace] : sentences);
}

export function getExplanation(
  card: CardData, periods: Period[], company: CompanyPageData['company'], view: 'quarterly' | 'annual', lang: Lang = 'en',
): Explanation {
  const { what, learnMore, typeNotes } = loadCardContent(card.id, lang);
  const { headings } = PHRASES[lang];
  const show = lang === 'he' ? isolateLatin : (text: string) => text;
  const sentences = describeCard(card, periods, company.currency, view, lang);
  const detail = sentences?.slice(1).join(' ');
  const typeNote = typeNotes?.[company.companyType];
  return {
    what: show(what),
    thisPeriod: sentences && show(sentences.join(' ')),
    headline: sentences && show(sentences[0]),
    detail: detail ? show(detail) : null,
    periodHeading: headings[view],
    learnMore: (['definition', 'calculation', 'whyItMatters', 'watchFor'] as const)
      .map((part) => ({ heading: headings[part], body: show(learnMore[part]) })),
    typeNote: typeNote ? show(typeNote) : null,
  };
}
