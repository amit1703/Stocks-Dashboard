'use client';

import type { JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import type { CompanyPageData } from '@/src/contract/types';
import { formatDate, formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { changeColor } from '@/src/ui/technical/changeColor';
import { StockScreens } from './StockScreens';
import { WatchlistButton } from './WatchlistButton';

export function CompanyHeader({ page }: { page: CompanyPageData }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const { company, price, nextReport } = page;
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pt-6 sm:pt-10">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <h1 className="flex flex-wrap items-baseline gap-x-4 text-5xl font-semibold tracking-tight sm:text-6xl">
            {company.ticker}{' '}
            <span className="text-xl font-normal tracking-normal text-muted sm:text-2xl"><Ltr>{company.name}</Ltr></span>
          </h1>
          <StockScreens ticker={company.ticker} current="fundamentals" />
        </div>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-3">
          {price ? (
            <>
              <span className="text-xl font-semibold">{formatValue(price.value, 'perShare', price.currency)}</span>
              {price.change !== null && (
                <span title={t.changeToday} className={`font-medium ${changeColor(price.change)}`}><Ltr>{formatChange(price.change, 'pct')}</Ltr></span>
              )}
              <span className="text-sm text-muted">{t.priceAsOf(formatDate(price.asOf, lang))}</span>
            </>
          ) : <span className="text-sm text-muted">{t.priceMissing}</span>}
          {nextReport && <span className="text-sm text-muted">{t.nextReport(formatDay(nextReport.date, lang), nextReport.estimated)}</span>}
        </div>
      </div>
      <WatchlistButton ticker={company.ticker} />
    </header>
  );
}
