'use client';

import type { JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import type { CompanyPageData } from '@/src/contract/types';
import { formatDate, formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { changeColor } from '@/src/ui/technical/changeColor';
import { TITLE } from './type';
import { StockScreens } from './StockScreens';
import { WatchlistButton } from './WatchlistButton';

export function CompanyHeader({ page }: { page: CompanyPageData }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const { company, price, nextReport } = page;
  return (
    // The two screens of the stock are small, and the largest words are the name of the company, with its ticker after it.
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 pt-4 sm:pt-8">
      <div className="min-w-0">
        <StockScreens ticker={company.ticker} current="fundamentals" />
        {/* Read as "NVDA NVIDIA", and shown with the name first. */}
        <h1 className="mt-1 flex flex-wrap items-baseline gap-x-4">
          <span className="order-2 text-sm font-semibold tracking-[0.05em] text-muted">{company.ticker}</span>{' '}
          <span className={`${TITLE} lg:text-[48px]`}><Ltr>{company.name}</Ltr></span>
        </h1>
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
