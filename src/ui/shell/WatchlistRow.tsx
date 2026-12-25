import Link from 'next/link';
import type { JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import type { WatchlistItem } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { stockPath, technicalPath } from './paths';
import { Sparkline } from './Sparkline';

const ICON = 'flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-xl text-muted hover:bg-panel-border hover:text-text disabled:cursor-default disabled:opacity-30';

const changeColour = (change: number | null) => (!change ? 'text-muted' : change > 0 ? 'text-pos' : 'text-neg');

/** pricesDay: the day of the newest price in the list, which the list shows once. move: only while the order is being changed. */
export function WatchlistRow({ item, pricesDay, onRemove, move }: {
  item: WatchlistItem; pricesDay: string | null; onRemove: () => void; move?: { up?: () => void; down?: () => void };
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const { nav } = t.technical.shell;
  const { ticker, name, price, priceTrend, revenueGrowthYoY, nextReport } = item;
  return (
    <li className="group @container flex items-start rounded-3xl px-4 hover:bg-panel">
      <div className="min-w-0 flex-1 py-6">
        <Link href={stockPath(ticker)} className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <span className="min-w-0 flex-1 basis-full @lg:basis-56">
            <span dir="ltr" className="block text-2xl leading-tight font-medium @2xl:text-[1.75rem] rtl:text-right">{name}</span>
            <Ltr className="mt-0.5 block text-sm text-muted rtl:text-right">{ticker}</Ltr>
          </span>
          <span className="flex min-h-11 flex-1 items-center @lg:flex-none"><Sparkline values={priceTrend} label={t.priceTrend} /></span>
          <span className="text-end @lg:w-28">
            <span className="block text-xl leading-tight font-medium"><Ltr>{formatValue(price?.value ?? null, 'perShare', price?.currency)}</Ltr></span>
            {price && <span className="block"><Ltr className={changeColour(price.change)}>{formatChange(price.change, 'pct')}</Ltr></span>}
            {price && price.asOf !== pricesDay && <span className="block text-xs text-muted">{t.priceFrom(formatDay(price.asOf, lang))}</span>}
          </span>
        </Link>
        <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
          {nextReport && <span>{t.nextReport(formatDay(nextReport.date, lang), nextReport.estimated)}</span>}
          {revenueGrowthYoY !== null && <span>{t.growthInYear(formatChange(revenueGrowthYoY, 'pct'))}</span>}
        </p>
        <div className="mt-4 flex gap-2">
          {[{ screen: nav.fundamentals, href: stockPath(ticker) }, { screen: nav.technical, href: technicalPath(ticker) }].map(({ screen, href }) => (
            <Link
              key={href} href={href} aria-label={`${screen} ${ticker}`}
              className="flex min-h-10 flex-1 items-center justify-center rounded-full bg-panel px-5 text-sm font-medium group-hover:bg-panel-border hover:ring-1 hover:ring-rule @lg:flex-none"
            >
              {screen}
            </Link>
          ))}
        </div>
      </div>
      <div className="ms-2 mt-5">
        {move ? (
          <>
            <button type="button" aria-label={t.moveUp(ticker)} disabled={!move.up} onClick={move.up} className={ICON}><span aria-hidden="true">↑</span></button>
            <button type="button" aria-label={t.moveDown(ticker)} disabled={!move.down} onClick={move.down} className={ICON}><span aria-hidden="true">↓</span></button>
          </>
        ) : (
          <button type="button" aria-label={t.watchlistRemove(ticker)} onClick={onRemove} className={ICON}><span aria-hidden="true">×</span></button>
        )}
      </div>
    </li>
  );
}
