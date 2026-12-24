'use client';

import Link from 'next/link';
import { useState, type JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import type { CardId } from '@/src/contract/ids';
import type { CardData, CompanyPageData } from '@/src/contract/types';
import { getExplanation } from '@/src/explain';
import { findTerms, getGlossary } from '@/src/explain/terms';
import { cardTitle, metricLabel } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { translateNote } from '@/src/i18n/notes';
import { ExplanationPart } from '@/src/ui/explain/ExplanationPart';
import { Headline } from '@/src/ui/explain/Headline';
import { chartAnchor, chartPath, stockPath, type Range, type View } from '@/src/ui/shell/paths';
import { ViewControls } from '@/src/ui/shell/ViewControls';
import { CardChart, cardForView } from './CardChart';
import { visibleCount } from './chartData';
import { FiguresTable } from './FiguresTable';
import { cardsInOrder } from './groups';
import { MetricChart } from './MetricChart';
import { keyFigures } from './stats';

const SECTION = 'text-sm font-medium tracking-wide text-muted uppercase';

/** One chart on a page of its own: larger, with figures for context, the full explanation and every number behind it. */
export function ChartPage({ page, cardId, initialView, initialRange }: {
  page: CompanyPageData; cardId: CardId; initialView?: View; initialRange?: Range;
}): JSX.Element | null {
  const lang = useLang();
  const t = useMessages();
  const quarterlyAvailable = page.quarterly.periods.length > 0;
  const [view, setView] = useState<View>(quarterlyAvailable ? initialView ?? 'quarterly' : 'annual');
  const [range, setRange] = useState<Range>(initialRange ?? 20);

  const { periods, cards } = page[view];
  const inOrder = cardsInOrder(cards);
  const index = inOrder.findIndex((c) => c.id === cardId);
  if (index < 0) return null;
  const card = cardForView(inOrder[index], view);
  const { ticker, currency } = page.company;
  const count = visibleCount(view, range);
  const { what, headline, detail, learnMore, typeNote } = getExplanation(card, periods, page.company, view, lang);
  const hasFigures = card.status !== 'unavailable' && card.id !== 'valuation';
  const stats = hasFigures ? keyFigures(card.series[0], periods, count) : [];

  const texts = [what, headline, detail, ...learnMore.map((part) => part.body), typeNote].filter(Boolean).join(' ');
  const termIds = new Set(findTerms(texts, lang).map((term) => term.id));
  const terms = getGlossary(lang).filter((entry) => termIds.has(entry.id));

  const arrow = (forward: boolean) => (
    <span aria-hidden="true" className="inline-block rtl:-scale-x-100">{forward ? '→' : '←'}</span>
  );
  const step = (other: CardData | undefined, label: string, forward: boolean) => other && (
    <Link href={chartPath(ticker, other.id, view, range)} className="group block">
      <span className="block text-sm text-muted">{!forward && arrow(false)} {label} {forward && arrow(true)}</span>
      <span className="text-lg font-medium group-hover:underline">{cardTitle(other.id, lang)}</span>
    </Link>
  );

  return (
    <article className="space-y-16 lg:space-y-20">
      <header>
        <Link
          href={`${stockPath(ticker, view, range)}#${chartAnchor(card.id)}`}
          className="inline-block rounded-full bg-panel px-5 py-2 text-sm font-medium hover:bg-panel-border"
        >
          {arrow(false)} {t.backTo(ticker)}
        </Link>
        <p className="mt-10 text-muted"><Ltr>{page.company.name}</Ltr></p>
        <h1 className="mt-1 text-5xl font-semibold tracking-tight sm:text-6xl">{cardTitle(card.id, lang)}</h1>
        <p className="mt-4 max-w-[60ch] text-lg text-muted">{what}</p>
      </header>

      <section aria-label={cardTitle(card.id, lang)}>
        {headline && (
          <p className="max-w-[52rem] text-2xl leading-snug font-medium tracking-tight sm:text-[2rem] sm:leading-[1.3]">
            <Headline text={headline} lang={lang} />
          </p>
        )}
        {detail && <p className="mt-3 max-w-[65ch] text-muted">{detail}</p>}
        <div className="mt-8 mb-6 flex justify-end">
          <ViewControls
            view={view} range={range} quarterlyAvailable={quarterlyAvailable}
            onViewChange={setView} onRangeChange={setRange}
          />
        </div>
        <CardChart card={card} page={page} view={view} range={range} size="page" />
        {card.status === 'partial' && card.note && <p className="mt-4 text-sm text-warn">{translateNote(card.note, lang)}</p>}
        <p className="mt-4 text-xs text-muted">{t.source(translateNote(card.sourceLabel, lang))}</p>
      </section>

      {stats.length > 0 && (
        <section aria-labelledby="key-figures">
          <h2 id="key-figures" className={SECTION}>{t.keyFigures} · {metricLabel(card.series[0].metric, lang)}</h2>
          <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-8 sm:grid-cols-3 lg:flex lg:justify-between">
            {stats.map((stat) => (
              <div key={stat.id} data-testid={`stat-${stat.id}`}>
                <dt className="text-sm text-muted">{t.stats[stat.id]}</dt>
                <dd className="mt-1 text-[1.75rem] leading-tight font-semibold [font-variant-numeric:proportional-nums]">
                  <Ltr>{formatValue(stat.value, card.series[0].unit, currency)}</Ltr>
                </dd>
                {stat.period && <dd className="mt-1 text-xs text-muted"><Ltr>{stat.period}</Ltr></dd>}
              </div>
            ))}
          </dl>
        </section>
      )}

      <section aria-labelledby="full-explanation">
        <h2 id="full-explanation" className={SECTION}>{t.fullExplanation}</h2>
        <div className="mt-6 grid gap-x-16 gap-y-9 text-lg md:grid-cols-2">
          {learnMore.map((part) => <ExplanationPart key={part.heading} {...part} />)}
          {typeNote !== null && <ExplanationPart heading={t.forThisKind} body={typeNote} />}
        </div>
      </section>

      {hasFigures && card.series.length > 1 && (
        <section aria-labelledby="each-measure">
          <h2 id="each-measure" className={SECTION}>{t.eachOnItsOwn}</h2>
          <div className="mt-6 grid gap-x-16 gap-y-12 md:grid-cols-2">
            {card.series.map((series) => (
              <div key={series.metric} data-testid={`alone-${series.metric}`}>
                <h3 className="mb-4 text-lg font-medium">{metricLabel(series.metric, lang)}</h3>
                <MetricChart card={{ ...card, series: [series] }} periods={periods} count={count} currency={currency} size="small" />
              </div>
            ))}
          </div>
        </section>
      )}

      {hasFigures && (
        <section aria-labelledby="all-figures">
          <h2 id="all-figures" className={SECTION}>{t.allFigures}</h2>
          <div className="mt-4">
            <FiguresTable card={card} periods={periods} count={count} currency={currency} />
          </div>
        </section>
      )}

      {terms.length > 0 && (
        <section aria-labelledby="terms">
          <h2 id="terms" className={SECTION}>{t.termsOnPage}</h2>
          <dl className="mt-6 grid gap-x-16 gap-y-7 md:grid-cols-2">
            {terms.map((entry) => (
              <div key={entry.id}>
                <dt className="text-lg font-medium">
                  <Link href={`/glossary#${entry.id}`} className="hover:underline">{entry.term}</Link>
                  {entry.english && <>{' '}<span className="font-normal text-muted"><Ltr>{entry.english}</Ltr></span></>}
                </dt>
                <dd className="mt-1 max-w-[65ch] text-muted">{entry.short}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <nav aria-label={t.otherCharts} className="flex justify-between gap-8">
        <div>{step(inOrder[index - 1], t.previous, false)}</div>
        <div className="text-end">{step(inOrder[index + 1], t.next, true)}</div>
      </nav>
    </article>
  );
}
