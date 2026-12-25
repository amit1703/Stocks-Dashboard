'use client';

import { useEffect, useState, type JSX } from 'react';
import { formatChange } from '@/src/contract/format';
import type { MarketIndex } from '@/src/contract/types';
import { formatDay, formatToday } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { Sparkline, toneOf } from '@/src/ui/shell/Sparkline';
import { TITLE } from '@/src/ui/shell/type';
import { timeOfDay } from './today';

const VALUE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** How a large index moved on the last trading day: its name and figures, with its line beside them, or under them on a phone. */
function Index({ index: { id, value, change, trend } }: { index: MarketIndex }): JSX.Element {
  const t = useMessages();
  const tone = !change ? 'text-muted' : change > 0 ? 'text-pos' : 'text-neg';
  return (
    <div className="min-w-0 max-md:flex-1 md:flex md:items-end md:gap-x-6">
      <div>
        <p className="text-sm text-muted md:text-[15px]"><bdi>{t.marketIndexes[id]}</bdi></p>
        <p className="mt-1 flex items-baseline gap-x-2.5">
          <Ltr className={`text-2xl leading-none font-semibold md:text-[28px] ${tone}`}>{formatChange(change, 'pct')}</Ltr>
          <Ltr className="text-[15px] text-muted">{VALUE.format(value)}</Ltr>
        </p>
      </div>
      <Sparkline values={trend} label={t.priceTrend} tone={toneOf(change)} className="h-12 w-full max-md:mt-3 md:w-36" />
    </div>
  );
}

/**
 * The top of the home page: the greeting with the day under it, and across from them how the market moved. On a phone
 * the market stands under the greeting. Nothing is said about the watchlist, whose list is right below.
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
    <div className="flex flex-wrap items-end justify-between gap-x-16 gap-y-8">
      {/* It holds its place, hidden, until the page knows the clock of the reader. */}
      <div className={now ? '' : 'invisible'}>
        <h1 className={TITLE}>{t.home.greetings[timeOfDay(now?.getHours() ?? 12)]}</h1>
        <p className="mt-2 text-base text-muted md:text-[17px]">
          {formatToday(now ?? new Date(0), lang)}
          {indexes && indexes.length > 0 && <><span aria-hidden="true"> · </span>{t.watchlistPrices(formatDay(indexes[0].asOf, lang))}</>}
        </p>
      </div>
      <section aria-label={t.marketTitle} className="flex min-h-14 items-end gap-x-8 max-md:w-full md:gap-x-14">
        {indexes?.length === 0 && <p className="text-muted">{t.marketFailed}</p>}
        {indexes?.map((index) => <Index key={index.id} index={index} />)}
      </section>
    </div>
  );
}
