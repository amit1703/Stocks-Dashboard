'use client';

import type { JSX } from 'react';
import type { CompanyPageData } from '@/src/contract/types';
import { ChartCard } from './ChartCard';
import { NotReportedList } from './NotReportedList';

export function CardGrid(
  { page, view, range }: { page: CompanyPageData; view: 'quarterly' | 'annual'; range: 20 | 12 | 4 },
): JSX.Element {
  const { cards } = page[view];
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {cards.filter((c) => c.status !== 'notReported').map((card) => (
          <ChartCard key={card.id} card={card} page={page} view={view} range={range} />
        ))}
      </div>
      <NotReportedList cards={cards.filter((c) => c.status === 'notReported')} />
    </div>
  );
}
