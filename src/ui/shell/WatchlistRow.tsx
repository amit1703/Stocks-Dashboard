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

const ICON = 'flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-xl text-muted hover:bg-panel-border hover:text-text disabled:cursor-default disabled:opacity-30';

const changeColour = (change: number | null) => (!change ? 'text-muted' : change > 0 ? 'text-pos' : 'text-neg');

/**
 * pricesDay: the day of the newest price in the list, which the list shows once. setup: what stands out in its chart now.
 * move: only while the order is being changed. A narrow row, which depends on the row and not on the screen, has no price line.
 */
export function WatchlistRow({ item, setup, pricesDay, onRemove, move }: {
  item: WatchlistItem; setup?: SetupGroup; pricesDay: string | null; onRemove: () => void; move?: { up?: () => void; down?: () => void };
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const { shell: { nav }, chart: { setupNames } } = t.technical;
  const { ticker, name, price, priceTrend, nextReport } = item;
  return (
    <li className="@container flex items-start px-4">
      <div className="min-w-0 flex-1 py-4 @lg:py-6">
        <div className="flex items-start gap-x-4 @lg:items-center @lg:gap-x-6">
          <span className="min-w-0 flex-1">
            <span dir="ltr" className="block text-xl leading-tight font-medium @lg:text-2xl @2xl:text-[1.75rem] rtl:text-right">{name}</span>
            <Ltr className="mt-0.5 block text-sm text-muted rtl:text-right">{ticker}</Ltr>
          </span>
          <span className="hidden min-h-11 items-center @lg:flex"><Sparkline values={priceTrend} label={t.priceTrend} tone={toneOf(price?.change)} /></span>
          <span className="shrink-0 text-end @lg:w-28">
            <span className="block text-xl leading-tight font-medium"><Ltr>{formatValue(price?.value ?? null, 'perShare', price?.currency)}</Ltr></span>
            {price && <span className="block"><Ltr className={changeColour(price.change)}>{formatChange(price.change, 'pct')}</Ltr></span>}
            {price && price.asOf !== pricesDay && <span className="block text-xs text-muted">{t.priceFrom(formatDay(price.asOf, lang))}</span>}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 @lg:mt-3">
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            {setup && <Link href={setupPath(ticker)} className="font-medium text-setup hover:underline">{setupNames[setup]}</Link>}
            {nextReport && <span>{t.nextReport(formatDay(nextReport.date, lang), nextReport.estimated)}</span>}
          </p>
          <div className="ms-auto flex gap-x-4 @lg:gap-x-2">
            {[{ screen: nav.fundamentals, href: stockPath(ticker) }, { screen: nav.technical, href: technicalPath(ticker) }].map(({ screen, href }) => (
              <Link
                key={href} href={href} aria-label={`${screen} ${ticker}`}
                className="flex min-h-9 items-center justify-center text-sm font-medium underline underline-offset-4 @lg:min-h-10 @lg:rounded-full @lg:bg-panel @lg:px-5 @lg:no-underline @lg:hover:bg-panel-border"
              >
                {screen}
              </Link>
            ))}
          </div>
        </div>
      </div>
      <div className="ms-1 mt-2 @lg:ms-2 @lg:mt-5">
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
