'use client';

import { useState, type JSX } from 'react';
import type { CompanyPageData } from '@/src/contract/types';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { ViewControls, type Range, type View } from '@/src/ui/shell/ViewControls';
import { CardGrid } from '@/src/ui/stock/CardGrid';
import { layOutCards } from '@/src/ui/stock/groups';
import { Tiles } from '@/src/ui/stock/Tiles';

export function StockView({ page }: { page: CompanyPageData }): JSX.Element {
  const t = useMessages();
  // Some foreign companies report to the SEC only once a year.
  const quarterlyAvailable = page.quarterly.periods.length > 0;
  const [view, setView] = useState<View>(quarterlyAvailable ? 'quarterly' : 'annual');
  const [range, setRange] = useState<Range>(20);
  const { tiles, periods, cards } = page[view];
  return (
    <div className="space-y-8">
      <Tiles tiles={tiles} periods={periods} currency={page.company.currency} />
      {/* On a desktop this stays in reach under the search bar. */}
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 bg-bg py-3 lg:sticky lg:top-[67px] lg:z-30 lg:border-b lg:border-panel-border">
        <nav aria-label={t.chartGroups} className="-mx-4 flex gap-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {layOutCards(cards).map((group) => (
            <a key={group.id} href={`#${group.id}`} className="whitespace-nowrap py-1 text-muted hover:text-text">{t.groups[group.id]}</a>
          ))}
        </nav>
        <ViewControls
          view={view}
          range={range}
          quarterlyAvailable={quarterlyAvailable}
          onViewChange={setView}
          onRangeChange={setRange}
        />
      </div>
      <CardGrid page={page} view={view} range={range} />
    </div>
  );
}
