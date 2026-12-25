import Link from 'next/link';
import type { JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import type { WatchlistItem } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { SetupGroup } from '@/src/technical/setups';
import { setupPath, stockPath, technicalPath } from './paths';
import { Sparkline, toneOf } from './Sparkline';

const ICON = 'flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-xl text-faint hover:bg-panel hover:text-text disabled:cursor-default disabled:opacity-30';

const changeColour = (change: number | null) => (!change ? 'text-muted' : change > 0 ? 'text-pos' : 'text-neg');

/**
 * One company of the watchlist, between two thin lines. In a wide list it is one line, whose parts stand under those of
 * the row above: the name, the price line, the price and its change, what stands out in the chart, the next report and
 * the two screens. In a narrow list, which depends on the list and not on the screen, it is two lines.
 * pricesDay: the day of the newest price in the list, which the list shows once. setup: what stands out in its chart now.
 * move: only while the order is being changed.
 */
export function WatchlistRow({ item, setup, pricesDay, onRemove, move }: {
  item: WatchlistItem; setup?: SetupGroup; pricesDay: string | null; onRemove: () => void; move?: { up?: () => void; down?: () => void };
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const { shell: { nav }, chart: { setupNames } } = t.technical;
  const { ticker, name, price, priceTrend, nextReport } = item;
  return (
    <li className="@container flex items-center gap-x-1 border-t border-line">
      <div className="min-w-0 flex-1 py-4 @[68rem]:flex @[68rem]:items-center @[68rem]:gap-x-8 @[68rem]:py-5">
        <div className="flex min-w-0 items-center gap-x-4 @[68rem]:flex-1 @[68rem]:gap-x-8">
          <span className="min-w-0 flex-1">
            <span dir="ltr" className="block text-[19px] leading-tight font-medium @lg:text-[21px] rtl:text-right">{name}</span>
            <Ltr className="mt-1 block text-[13px] text-muted rtl:text-right">{ticker}</Ltr>
          </span>
          <Sparkline values={priceTrend} label={t.priceTrend} tone={toneOf(price?.change)} className="h-9 w-20 @max-xs:hidden @lg:w-28" />
          <span className="shrink-0 text-end @[68rem]:flex @[68rem]:w-40 @[68rem]:items-baseline @[68rem]:justify-between">
            <span className="block text-[17px] leading-tight font-medium"><Ltr>{formatValue(price?.value ?? null, 'perShare', price?.currency)}</Ltr></span>
            {price && <span className="block text-[15px] font-semibold @[68rem]:text-[17px]"><Ltr className={changeColour(price.change)}>{formatChange(price.change, 'pct')}</Ltr></span>}
            {price && price.asOf !== pricesDay && <span className="block text-xs text-muted @[68rem]:hidden">{t.priceFrom(formatDay(price.asOf, lang))}</span>}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 @[68rem]:mt-0 @[68rem]:w-[33rem] @[68rem]:flex-nowrap">
          <p className="flex min-w-0 flex-wrap gap-x-4 gap-y-1 text-sm text-muted @[68rem]:grid @[68rem]:flex-1 @[68rem]:grid-cols-[9.5rem_1fr] @[68rem]:gap-x-6">
            {setup ? <Link href={setupPath(ticker)} className="font-medium text-setup hover:underline">{setupNames[setup]}</Link> : <span className="@max-[68rem]:hidden" />}
            {nextReport && <span>{t.nextReport(formatDay(nextReport.date, lang), nextReport.estimated)}</span>}
          </p>
          <div className="ms-auto flex shrink-0 gap-x-5">
            {[{ screen: nav.fundamentals, href: stockPath(ticker) }, { screen: nav.technical, href: technicalPath(ticker) }].map(({ screen, href }) => (
              <Link key={href} href={href} aria-label={`${screen} ${ticker}`} className="flex min-h-9 items-center text-sm text-muted hover:text-text">
                {screen}
              </Link>
            ))}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 @max-[68rem]:flex-col">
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
