'use client';

import { useEffect, useState, type JSX } from 'react';
import { formatChange } from '@/src/contract/format';
import type { MarketIndex, WatchlistItem } from '@/src/contract/types';
import { formatDay, formatToday } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { Sparkline } from '@/src/ui/shell/Sparkline';
import { Icon } from './icons';
import { aboutToday, timeOfDay } from './today';

const VALUE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const TONES = { up: 'font-medium text-pos', down: 'font-medium text-neg', name: 'font-medium' };
const LOOKS = {
  morning: { colour: 'text-amber', glow: 'var(--amber)' },
  afternoon: { colour: 'text-blue', glow: 'var(--blue)' },
  evening: { colour: 'text-violet', glow: 'var(--violet)' },
};

/** How a large index moved on the last trading day. */
function Index({ index: { id, value, change, trend } }: { index: MarketIndex }): JSX.Element {
  const t = useMessages();
  const tone = !change ? 'text-muted' : change > 0 ? 'text-pos' : 'text-neg';
  return (
    <div className="min-w-0">
      <p className="text-sm text-muted"><bdi>{t.marketIndexes[id]}</bdi></p>
      <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <Ltr className={`text-3xl font-semibold tracking-tight ${tone}`}>{formatChange(change, 'pct')}</Ltr>
        <Ltr className="text-muted">{VALUE.format(value)}</Ltr>
      </p>
      <div className="mt-2"><Sparkline values={trend} label={t.priceTrend} /></div>
    </div>
  );
}

/** The top of the home page: a greeting, the day, what there is to say about it, and the market. */
export function Welcome({ items }: { items: WatchlistItem[] }): JSX.Element {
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

  const part = timeOfDay(now?.getHours() ?? 12);
  const { colour, glow } = LOOKS[part];
  const sentences = now ? aboutToday(indexes ?? [], items, t.home, now.getTime()) : [];
  return (
    <div className="relative grid grid-cols-1 items-center gap-x-20 gap-y-8 lg:grid-cols-2">
      {/* A soft light behind the greeting, in the colour of the time of day. */}
      {now && (
        <div
          aria-hidden="true" className="pointer-events-none absolute start-0 -top-10 -z-10 h-96 w-full max-w-4xl opacity-20"
          style={{ background: `radial-gradient(closest-side, ${glow}, transparent)` }}
        />
      )}
      <div className={now ? '' : 'invisible'}>
        <p className="text-muted">{formatToday(now ?? new Date(0), lang)}</p>
        <h1 className={`mt-2 flex items-center gap-x-4 text-4xl font-semibold tracking-tight sm:text-5xl ${colour}`}>
          <Icon name={part} className="size-9 shrink-0 sm:size-11" />{t.home.greetings[part]}
        </h1>
        <p className="mt-4 min-h-14 max-w-[46ch] text-lg leading-relaxed sm:text-xl sm:leading-relaxed">
          {sentences.map((pieces, i) => (
            <span key={i}>{i > 0 && ' '}{pieces.map(({ text, tone }, j) => (tone ? <bdi key={j} className={TONES[tone]}>{text}</bdi> : text))}</span>
          ))}
        </p>
      </div>
      <section aria-label={t.marketTitle} className="min-h-32">
        {indexes?.length === 0 && <p className="text-muted">{t.marketFailed}</p>}
        {indexes && indexes.length > 0 && (
          <>
            <div className="flex flex-wrap gap-x-14 gap-y-6">{indexes.map((index) => <Index key={index.id} index={index} />)}</div>
            <p className="mt-2 text-sm text-muted">{formatDay(indexes[0].asOf, lang)}</p>
          </>
        )}
      </section>
    </div>
  );
}
