import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import type { CompanyPageData } from '@/src/contract/types';
import { WatchlistButton } from './WatchlistButton';

const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

export function CompanyHeader({ page }: { page: CompanyPageData }): JSX.Element {
  const { company, price } = page;
  const latest = page.quarterly.periods.at(-1) ?? page.annual.periods.at(-1);
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-baseline gap-x-3 font-serif text-4xl font-medium sm:text-5xl">
          {company.ticker}{' '}
          <span className="text-2xl font-normal text-muted sm:text-3xl">{company.name}</span>
        </h1>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-3">
          {price ? (
            <>
              <span className="text-xl font-semibold">{formatValue(price.value, 'perShare', price.currency)}</span>
              <span className="text-sm text-muted">Price as of {DATE.format(new Date(price.asOf))}</span>
            </>
          ) : <span className="text-sm text-muted">Price not available</span>}
        </div>
        {latest && <p className="mt-1 text-sm text-muted">{`${latest.label} (${latest.calendarLabel})`}</p>}
      </div>
      <WatchlistButton ticker={company.ticker} />
    </header>
  );
}
