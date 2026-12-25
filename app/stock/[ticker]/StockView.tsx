'use client';

import type { JSX, ReactNode } from 'react';
import type { CompanyPageData } from '@/src/contract/types';
import { useMessages } from '@/src/i18n/LanguageProvider';
import type { Strength } from '@/src/strength/strength';
import { chartPath } from '@/src/ui/shell/paths';
import { ViewControls } from '@/src/ui/shell/ViewControls';
import { CardGrid } from '@/src/ui/stock/CardGrid';
import { GroupNav } from '@/src/ui/stock/GroupNav';
import { chartGroups } from '@/src/ui/stock/groups';
import { StrengthChecks } from '@/src/ui/stock/StrengthChecks';
import { MarketTiles, Tiles } from '@/src/ui/stock/Tiles';
import { useViewChoice } from '@/src/ui/stock/useViewChoice';

const NEWS = 'company-news'; // and beside it, what the investors think
const REVIEW = 'ai-review';

export function StockView({ page, strength, review, voices, news }: {
  page: CompanyPageData; strength?: Strength | null; review?: ReactNode; voices?: ReactNode; news?: ReactNode;
}): JSX.Element {
  const t = useMessages();
  // Some foreign companies report to the SEC only once a year.
  const quarterlyAvailable = page.quarterly.periods.length > 0;
  const { view, range, setView, setRange } = useViewChoice(quarterlyAvailable);
  const { tiles, periods, cards } = page[view];
  const sections = [
    ...(review ? [{ id: REVIEW, title: t.review.title }] : []),
    ...chartGroups(cards).map(({ id }) => ({ id, title: t.groups[id] })),
    ...(news ? [{ id: NEWS, title: voices ? t.voices.onStock.menu : t.news }] : []),
  ];
  const bar = 'bg-bg/90 backdrop-blur';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_auto]">
      <div className="space-y-7 lg:col-span-2">
        {strength && <StrengthChecks strength={strength} />}
        <MarketTiles page={page} view={view} href={chartPath(page.company.ticker, 'valuation', view, range)} />
        <Tiles tiles={tiles} periods={periods} currency={page.company.currency} isFinancial={page.company.isFinancial} />
      </div>
      <GroupNav
        label={t.chartGroups} sections={sections}
        className={`sticky top-(--bar) z-30 -mx-5 mt-8 px-5 sm:mx-0 sm:px-0 lg:col-start-1 lg:row-start-2 lg:py-1.5 ${bar}`}
      />
      {review && <div id={REVIEW} className="mt-8 scroll-mt-28 lg:col-span-2 lg:row-start-3 lg:scroll-mt-36">{review}</div>}
      {/* On a phone the controls stand above the charts. On a desktop they stay under the search bar, beside the links to the parts of the page. */}
      <div className={`mt-12 flex items-center py-1.5 lg:sticky lg:top-(--bar) lg:z-30 lg:col-start-2 lg:row-start-2 lg:mt-8 ${bar}`}>
        <ViewControls
          view={view}
          range={range}
          quarterlyAvailable={quarterlyAvailable}
          onViewChange={setView}
          onRangeChange={setRange}
        />
      </div>
      <div className="mt-8 space-y-16 lg:col-span-2 lg:row-start-4 lg:mt-16">
        <CardGrid page={page} view={view} range={range} />
        {news && (
          <div id={NEWS} className="grid scroll-mt-28 gap-x-16 gap-y-14 lg:scroll-mt-36 lg:grid-cols-2">
            <div className="min-w-0">{news}</div>
            {/* On the right in both languages. */}
            {voices && <div className="min-w-0 lg:rtl:order-first">{voices}</div>}
          </div>
        )}
      </div>
    </div>
  );
}
