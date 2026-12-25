'use client';

import { useEffect, useState, type JSX } from 'react';
import { formatChange } from '@/src/contract/format';
import type { MarketIndex, WatchlistItem } from '@/src/contract/types';
import { formatDay, formatToday } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { Sparkline, toneOf } from '@/src/ui/shell/Sparkline';
import { aboutToday, timeOfDay, type Piece } from './today';

const VALUE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const TONES = { up: 'font-medium text-pos', down: 'font-medium text-neg', name: 'font-medium text-text' };

/** A sentence about the day. Only what went up or down, or a name, stands out in it. */
const Sentence = ({ pieces }: { pieces: Piece[] }): JSX.Element => (
  <>{pieces.map(({ text, tone }, i) => (tone ? <bdi key={i} className={TONES[tone]}>{text}</bdi> : text))}</>
);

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
 * The top of the home page. The largest words are what happened in the watchlist, and the greeting stands above them
 * with the day. Without anything to say about the watchlist, the greeting is the title. Under them: the next report, and
 * the market on one line. ready: false while the watchlist is on its way, so that one title does not replace another.
 */
export function Welcome({ items, ready = true }: { items: WatchlistItem[]; ready?: boolean }): JSX.Element {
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

  const greeting = t.home.greetings[timeOfDay(now?.getHours() ?? 12)];
  const [main, ...rest] = now ? aboutToday(items, t.home, lang, now.getTime()) : [];
  return (
    <div>
      <div className={now && ready ? '' : 'invisible'}>
        <p className="text-sm text-muted md:text-[15px]">
          {formatToday(now ?? new Date(0), lang)}{main && <><span aria-hidden="true"> · </span>{greeting}</>}
        </p>
        <h1 className="mt-2.5 max-w-[20em] text-[31px] leading-[1.16] font-light tracking-[-0.015em] text-balance sm:text-[40px] md:mt-3.5 lg:text-[56px]">
          {main ? <Sentence pieces={main} /> : greeting}
        </h1>
        {rest.length > 0 && (
          <p className="mt-3 text-[17px] text-muted md:mt-4 md:text-[21px]">
            {rest.map((pieces, i) => <span key={i}>{i > 0 && ' '}<Sentence pieces={pieces} /></span>)}
          </p>
        )}
      </div>
      <section aria-label={t.marketTitle} className="mt-6 flex min-h-7 flex-wrap items-center gap-x-6 gap-y-3.5 md:mt-10 md:gap-x-12">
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
