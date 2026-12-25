'use client';

import Link from 'next/link';
import type { JSX } from 'react';
import type { MetricId } from '@/src/contract/ids';
import type { CardData, CompanyPageData } from '@/src/contract/types';
import { getExplanation } from '@/src/explain';
import { lastReportedIndex } from '@/src/explain/sentences';
import { cardTitle, periodLabel } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { chartAnchor, chartPath, type Range, type View } from '@/src/ui/shell/paths';
import { CardChart } from './CardChart';

/** One chart on the stock page: its name, one plain sentence, the chart, and a way to its own page. */
export function ChartCard({ card, page, view, range, className = '' }: {
  card: CardData; page: CompanyPageData; view: View; range: Range; className?: string;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const title = cardTitle(card.id, lang);
  const { periods, tiles } = page[view];
  const { summary } = getExplanation(card, periods, page.company, view, lang);
  // Named only when the newest period has no figure yet, because the sentence is then about an older one.
  const last = Math.max(...card.series.map(lastReportedIndex));
  const older = last >= 0 && last < periods.length - 1 ? periodLabel(periods[last].label, lang) : null;
  // Revenue growth stands in the revenue tile, as its changes.
  const inTiles = new Set<MetricId>([...tiles.map((tile) => tile.metric), 'revenueGrowthYoY', 'revenueGrowthQoQ']);

  return (
    <section data-testid={`card-${card.id}`} id={chartAnchor(card.id)} aria-labelledby={`${card.id}-title`} className={`min-w-0 scroll-mt-44 lg:scroll-mt-40 ${className}`}>
      <div className="flex items-start justify-between gap-x-6">
        <h3 id={`${card.id}-title`} className="text-xl font-medium">
          {title}{older && <span className="text-base font-normal text-muted">{` · ${older}`}</span>}
        </h3>
        <Link
          href={chartPath(page.company.ticker, card.id, view, range)}
          aria-label={t.learnMoreAbout(title)}
          className="rounded-full bg-panel px-4 py-1.5 text-sm font-medium whitespace-nowrap hover:bg-panel-border"
        >
          {t.learnMore}
        </Link>
      </div>
      {summary && <p className="mt-1 max-w-[65ch] text-muted">{summary}</p>}
      <div className="mt-5">
        <CardChart card={card} page={page} view={view} range={range} size="small" legendValue={(metric) => !inTiles.has(metric)} />
      </div>
      {card.status === 'partial' && card.note && <p className="mt-3 text-sm text-warn">{translateNote(card.note, lang)}</p>}
    </section>
  );
}
