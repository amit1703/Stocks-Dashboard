'use client';

import type { JSX } from 'react';
import type { CompanyPageData } from '@/src/contract/types';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { ChartCard } from './ChartCard';
import { layOutCards } from './groups';
import { LearnMoreDialog } from './LearnMoreDialog';
import { NotReportedList } from './NotReportedList';
import { useLearnMore } from './useLearnMore';

export function CardGrid(
  { page, view, range }: { page: CompanyPageData; view: 'quarterly' | 'annual'; range: 20 | 12 | 4 },
): JSX.Element {
  const t = useMessages();
  const { cards } = page[view];
  const groups = layOutCards(cards);
  const inOrder = groups.flatMap((g) => g.rows.flat()).map(({ card }) => card);
  const learnMore = useLearnMore();
  const openIndex = inOrder.findIndex((c) => c.id === learnMore.openId);

  return (
    <div className="space-y-16 lg:space-y-24">
      {groups.map((group) => (
        <section key={group.id} id={group.id} aria-labelledby={`${group.id}-title`} className="scroll-mt-32 sm:scroll-mt-24 lg:scroll-mt-36">
          <h2 id={`${group.id}-title`} className="border-t-2 border-rule pt-3 font-serif text-3xl font-medium">
            {t.groups[group.id]}
          </h2>
          <div className="mt-6 space-y-10 lg:space-y-14">
            {group.rows.map((row) => (
              <div
                key={row[0].card.id}
                className={`border-panel-border not-first:border-t not-first:pt-8 ${row.length > 1 ? 'grid gap-x-12 gap-y-10 lg:grid-cols-2' : ''}`}
              >
                {row.map(({ card, size }) => (
                  <ChartCard
                    key={card.id} card={card} size={size} page={page} view={view} range={range}
                    onLearnMore={() => learnMore.open(card.id)}
                  />
                ))}
              </div>
            ))}
          </div>
        </section>
      ))}
      <NotReportedList cards={cards.filter((c) => c.status === 'notReported')} />
      {openIndex >= 0 && (
        <LearnMoreDialog
          card={inOrder[openIndex]} page={page} view={view} range={range}
          previous={inOrder[openIndex - 1]?.id} next={inOrder[openIndex + 1]?.id}
          onShow={learnMore.show} onClose={learnMore.close}
        />
      )}
    </div>
  );
}
