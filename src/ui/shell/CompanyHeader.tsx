'use client';

import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import type { CompanyPageData } from '@/src/contract/types';
import { calendarLabel, formatDate } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { WatchlistButton } from './WatchlistButton';

export function CompanyHeader({ page }: { page: CompanyPageData }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const { company, price } = page;
  const latest = page.quarterly.periods.at(-1) ?? page.annual.periods.at(-1);
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-baseline gap-x-3 font-serif text-4xl font-medium sm:text-5xl">
          {company.ticker}{' '}
          <span className="text-2xl font-normal text-muted sm:text-3xl"><Ltr>{company.name}</Ltr></span>
        </h1>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-3">
          {price ? (
            <>
              <span className="text-xl font-semibold">{formatValue(price.value, 'perShare', price.currency)}</span>
              <span className="text-sm text-muted">{t.priceAsOf(formatDate(price.asOf, lang))}</span>
            </>
          ) : <span className="text-sm text-muted">{t.priceMissing}</span>}
        </div>
        {latest && <p className="mt-1 text-sm text-muted">{`${latest.label} (${calendarLabel(latest.calendarLabel, lang)})`}</p>}
      </div>
      <WatchlistButton ticker={company.ticker} />
    </header>
  );
}
