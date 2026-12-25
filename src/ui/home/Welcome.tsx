'use client';

import { useEffect, useState, type JSX } from 'react';
import { formatChange } from '@/src/contract/format';
import type { MarketIndex } from '@/src/contract/types';
import { formatDay, formatToday } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { Sparkline, toneOf } from '@/src/ui/shell/Sparkline';
import { timeOfDay } from './today';

const VALUE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** How a large index moved on the last trading day, on one line. */
function Index({ index: { id, value, change, trend } }: { index: MarketIndex }): JSX.Element {
  const t = useMessages();
  const tone = !change ? 'text-muted' : change > 0 ? 'text-pos' : 'text-neg';
  return (
    <div className="flex items-center gap-x-2 md:gap-x-3.5">
      <span className="text-sm text-muted"><bdi>{t.marketIndexes[id]}</bdi></span>
      <Ltr className={`text-[17px] font-semibold md:text-xl ${tone}`}>{formatChange(change, 'pct')}</Ltr>
      <Ltr className="text-[15px] text-muted max-md:hidden">{VALUE.format(value)}</Ltr>
      <Sparkline values={trend} label={t.priceTrend} tone={toneOf(change)} className="h-7 w-11 md:w-22" />
    </div>
  );
}

/**
 * The top of the home page: the day and the greeting on one small line, and the market on one line under it.
 * Nothing here is large and nothing is said about the watchlist, so that the lists themselves start high on the screen.
 */
export function Welcome(): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const [now, setNow] = useState<Date | null>(null);   // the server does not know the reader's clock
  const [indexes, setIndexes] = useState<MarketIndex[] | null>(null);

  useEffect(() => {
    let active = true;
    setNow(new Date());
    fetch('/api/market')
      .then((response) => (response.ok ? response.json() : []), () => [])
      .then((list: MarketIndex[]) => { if (active) setIndexes(list); });
    return () => { active = false; };
  }, []);

  return (
    <div>
      {/* It holds its place, hidden, until the page knows the clock of the reader. */}
      <h1 className={`text-sm text-muted md:text-[15px] ${now ? '' : 'invisible'}`}>
        {formatToday(now ?? new Date(0), lang)}<span aria-hidden="true"> · </span>{t.home.greetings[timeOfDay(now?.getHours() ?? 12)]}
      </h1>
      <section aria-label={t.marketTitle} className="mt-4.5 flex min-h-7 flex-wrap items-center gap-x-6 gap-y-3.5 md:mt-7 md:gap-x-12">
        {indexes?.length === 0 && <p className="text-muted">{t.marketFailed}</p>}
        {indexes && indexes.length > 0 && (
          <>
            {indexes.map((index) => <Index key={index.id} index={index} />)}
            <span className="text-[13px] text-faint">{t.watchlistPrices(formatDay(indexes[0].asOf, lang))}</span>
          </>
        )}
      </section>
    </div>
  );
}
