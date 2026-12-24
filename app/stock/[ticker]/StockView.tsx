'use client';

import { useState, type JSX } from 'react';
import type { CompanyPageData } from '@/src/contract/types';
import { ViewControls, type Range, type View } from '@/src/ui/shell/ViewControls';
import { CardGrid } from '@/src/ui/stock/CardGrid';
import { Tiles } from '@/src/ui/stock/Tiles';

export function StockView({ page }: { page: CompanyPageData }): JSX.Element {
  // Some foreign companies report to the SEC only once a year.
  const quarterlyAvailable = page.quarterly.periods.length > 0;
  const [view, setView] = useState<View>(quarterlyAvailable ? 'quarterly' : 'annual');
  const [range, setRange] = useState<Range>(20);
  const { tiles, periods } = page[view];
  return (
    <div className="space-y-4">
      <Tiles tiles={tiles} periods={periods} currency={page.company.currency} />
      <ViewControls
        view={view}
        range={range}
        quarterlyAvailable={quarterlyAvailable}
        onViewChange={setView}
        onRangeChange={setRange}
      />
      <CardGrid page={page} view={view} range={range} />
    </div>
  );
}
