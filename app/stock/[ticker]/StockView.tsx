'use client';

import type { JSX, ReactNode } from 'react';
import type { CompanyPageData } from '@/src/contract/types';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { chartPath } from '@/src/ui/shell/paths';
import { ViewControls } from '@/src/ui/shell/ViewControls';
import { CardGrid } from '@/src/ui/stock/CardGrid';
import { GroupNav } from '@/src/ui/stock/GroupNav';
import { chartGroups } from '@/src/ui/stock/groups';
import { MarketTiles, Tiles } from '@/src/ui/stock/Tiles';
import { useViewChoice } from '@/src/ui/stock/useViewChoice';

const VOICES = 'investors';
const NEWS = 'company-news';
const REVIEW = 'ai-review';

export function StockView({ page, review, voices, news }: { page: CompanyPageData; review?: ReactNode; voices?: ReactNode; news?: ReactNode }): JSX.Element {
  const t = useMessages();
  // Some foreign companies report to the SEC only once a year.
  const quarterlyAvailable = page.quarterly.periods.length > 0;
  const { view, range, setView, setRange } = useViewChoice(quarterlyAvailable);
  const { tiles, periods, cards } = page[view];
  const sections = [
    ...chartGroups(cards).map(({ id }) => ({ id, title: t.groups[id] })),
    ...(review ? [{ id: REVIEW, title: t.review.title }] : []),
    ...(voices ? [{ id: VOICES, title: t.voices.onStock.menu }] : []),
    ...(news ? [{ id: NEWS, title: t.news }] : []),
  ];
  const bar = 'bg-bg/90 backdrop-blur';
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_auto]">
      <div className="space-y-7 lg:col-span-2">
        <MarketTiles page={page} view={view} href={chartPath(page.company.ticker, 'valuation', view, range)} />
        <Tiles tiles={tiles} periods={periods} currency={page.company.currency} isFinancial={page.company.isFinancial} />
      </div>
      {/* The links to the parts of the page stay under the search bar, and on a desktop so do the controls beside them. */}
      <div className={`mt-8 flex items-center py-1.5 lg:sticky lg:top-[72px] lg:z-30 lg:col-start-2 lg:row-start-2 ${bar}`}>
        <ViewControls
          view={view}
          range={range}
          quarterlyAvailable={quarterlyAvailable}
          onViewChange={setView}
          onRangeChange={setRange}
        />
      </div>
      <GroupNav
        label={t.chartGroups} sections={sections}
        className={`sticky top-[116px] z-30 -mx-5 px-5 sm:mx-0 sm:px-0 lg:top-[72px] lg:col-start-1 lg:row-start-2 lg:mt-8 lg:py-1.5 ${bar}`}
      />
      <div className="mt-8 space-y-16 lg:col-span-2">
        <CardGrid page={page} view={view} range={range} />
        {review && <div id={REVIEW} className="scroll-mt-44 lg:scroll-mt-40">{review}</div>}
        {voices && <div id={VOICES} className="scroll-mt-44 lg:scroll-mt-40">{voices}</div>}
        {news && <div id={NEWS} className="scroll-mt-44 lg:scroll-mt-40">{news}</div>}
      </div>
    </div>
  );
}
