import type { CardId } from '@/src/contract/ids';
import type { CardData, CompanyPageData, Period, Series } from '@/src/contract/types';
import { isolateLatin } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';
import { loadCardContent } from './content';
import { PHRASES } from './phrases';
import {
  describeCashAgainstDebt, describeInventoryAgainstRevenue, describeMove, describePace, describeStreak, indexBefore, lastReportedIndex,
} from './sentences';

export interface Explanation {
  what: string;
  /** Where the latest period stands, in one sentence without figures. */
  summary: string | null;
  /** What else the history shows, for the page of the chart. */
  detail: string | null;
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

function describeCard(card: CardData, periods: Period[], view: 'quarterly' | 'annual', lang: Lang): { summary: string | null; detail: string | null } {
  const series = describedSeries(card);
  if (!series || card.status === 'notReported' || card.status === 'unavailable') return { summary: null, detail: null };
  const pace = paceOf(card, series, periods, lang);
  if (card.id === 'revenueGrowth') return { summary: pace ?? describeMove(series, periods, view, lang), detail: null };
  const summary = (card.id === 'cashDebt' && describeCashAgainstDebt(card, lang))
    || (card.id === 'inventory' && describeInventoryAgainstRevenue(card, lang))
    || describeMove(series, periods, view, lang);
  return { summary, detail: [pace, summary && describeStreak(series, periods, view, lang)].filter(Boolean).join(' ') || null };
}

export function getExplanation(
  card: CardData, periods: Period[], company: CompanyPageData['company'], view: 'quarterly' | 'annual', lang: Lang = 'en',
): Explanation {
  const { what, learnMore, typeNotes } = loadCardContent(card.id, lang);
  const { headings } = PHRASES[lang];
  const show = lang === 'he' ? isolateLatin : (text: string) => text;
  const { summary, detail } = describeCard(card, periods, view, lang);
  const typeNote = typeNotes?.[company.companyType];
  return {
    what: show(what),
    summary: summary && show(summary),
    detail: detail && show(detail),
    learnMore: (['definition', 'calculation', 'whyItMatters', 'watchFor'] as const)
      .map((part) => ({ heading: headings[part], body: show(learnMore[part]) })),
    typeNote: typeNote ? show(typeNote) : null,
  };
}
