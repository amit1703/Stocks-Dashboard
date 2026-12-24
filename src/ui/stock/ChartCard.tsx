'use client';

import type { JSX } from 'react';
import type { CardData, CompanyPageData } from '@/src/contract/types';
import { getExplanation } from '@/src/explain';
import { cardTitle } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { ExplanationBlock } from '@/src/ui/explain/ExplanationBlock';
import { CardChart, cardForView } from './CardChart';
import type { LaidOutCard } from './groups';
import { LatestFigures } from './LatestFigures';

export function ChartCard({ card, size, page, view, range, onLearnMore }: {
  card: CardData; size: LaidOutCard['size']; page: CompanyPageData;
  view: 'quarterly' | 'annual'; range: 20 | 12 | 4; onLearnMore: () => void;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const title = cardTitle(card.id, lang);
  const { periods } = page[view];
  const hasFigures = card.status !== 'unavailable' && card.id !== 'valuation';

  return (
    <section
      data-testid={`card-${card.id}`}
      className={`grid min-w-0 content-start gap-x-12 gap-y-5 ${size === 'half' ? '' : 'lg:grid-cols-[minmax(0,1fr)_20rem]'}`}
    >
      <div className="min-w-0">
        <h3 className={`mb-4 font-semibold ${size === 'lead' ? 'text-2xl' : 'text-xl'}`}>{title}</h3>
        <CardChart card={card} page={page} view={view} range={range} size={size === 'lead' ? 'lead' : 'standard'} />
        {card.status === 'partial' && card.note && <p className="mt-3 text-sm text-warn">{translateNote(card.note, lang)}</p>}
        <p className="mt-3 text-xs text-muted">{t.source(translateNote(card.sourceLabel, lang))}</p>
      </div>
      <div className={`min-w-0 space-y-5 ${size === 'half' ? '' : 'lg:pt-1'}`}>
        {hasFigures && <LatestFigures card={cardForView(card, view)} periods={periods} currency={page.company.currency} />}
        <ExplanationBlock
          explanation={getExplanation(card, periods, page.company, view, lang)}
          title={title}
          onLearnMore={onLearnMore}
        />
      </div>
    </section>
  );
}
