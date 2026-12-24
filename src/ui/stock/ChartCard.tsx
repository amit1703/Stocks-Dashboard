'use client';

import Link from 'next/link';
import type { JSX } from 'react';
import type { CardData, CompanyPageData } from '@/src/contract/types';
import { getExplanation } from '@/src/explain';
import { lastReportedIndex } from '@/src/explain/sentences';
import { cardTitle } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { Headline } from '@/src/ui/explain/Headline';
import { withTerms } from '@/src/ui/explain/withTerms';
import { chartAnchor, chartPath, type Range, type View } from '@/src/ui/shell/paths';
import { CardChart } from './CardChart';

/** One chart on the stock page: what it says in a sentence, the chart, and a way to its own page. */
export function ChartCard({ card, page, view, range }: {
  card: CardData; page: CompanyPageData; view: View; range: Range;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const title = cardTitle(card.id, lang);
  const { periods } = page[view];
  const { what, headline, detail } = getExplanation(card, periods, page.company, view, lang);
  const latest = periods[Math.max(...card.series.map(lastReportedIndex))];

  return (
    <section data-testid={`card-${card.id}`} id={chartAnchor(card.id)} aria-labelledby={`${card.id}-title`} className="scroll-mt-28 lg:scroll-mt-40">
      <h3 id={`${card.id}-title`} className="text-muted">
        {title}{latest && <>{' · '}<bdi dir="ltr">{latest.label}</bdi></>}
      </h3>
      {headline && (
        <p className="mt-2 max-w-[52rem] text-2xl leading-snug font-medium tracking-tight sm:text-[2rem] sm:leading-[1.3]">
          <Headline text={headline} lang={lang} />
        </p>
      )}
      {detail && <p className="mt-3 max-w-[65ch] text-muted">{detail}</p>}
      <div className="mt-8">
        <CardChart card={card} page={page} view={view} range={range} size="standard" />
      </div>
      {card.status === 'partial' && card.note && <p className="mt-4 text-sm text-warn">{translateNote(card.note, lang)}</p>}
      <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-10 gap-y-3">
        <p className="max-w-[65ch] text-muted">{withTerms(what, lang)}</p>
        <Link
          href={chartPath(page.company.ticker, card.id, view, range)}
          aria-label={t.learnMoreAbout(title)}
          className="rounded-full bg-panel px-5 py-2 text-sm font-medium whitespace-nowrap hover:bg-panel-border"
        >
          {t.learnMore} <span aria-hidden="true" className="inline-block rtl:-scale-x-100">→</span>
        </Link>
      </div>
      <p className="mt-4 text-xs text-muted">{t.source(translateNote(card.sourceLabel, lang))}</p>
    </section>
  );
}
