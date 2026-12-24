'use client';

import type { JSX } from 'react';
import type { CompanyPageData } from '@/src/contract/types';
import { useMessages } from '@/src/i18n/LanguageProvider';
import type { Range, View } from '@/src/ui/shell/paths';
import { ChartCard } from './ChartCard';
import { layOutCards } from './groups';
import { NotReportedList } from './NotReportedList';

export function CardGrid({ page, view, range }: { page: CompanyPageData; view: View; range: Range }): JSX.Element {
  const t = useMessages();
  const { cards } = page[view];

  return (
    <div className="space-y-24 lg:space-y-32">
      {layOutCards(cards).map((group) => (
        <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-28 lg:scroll-mt-40">
          <h2 id={`${group.id}-title`} className="text-sm font-medium tracking-wide text-muted uppercase">{t.groups[group.id]}</h2>
          <div className="mt-6 space-y-20 lg:space-y-24">
            {group.cards.map((card) => <ChartCard key={card.id} card={card} page={page} view={view} range={range} />)}
          </div>
        </section>
      ))}
      <NotReportedList cards={cards.filter((c) => c.status === 'notReported')} />
    </div>
  );
}
