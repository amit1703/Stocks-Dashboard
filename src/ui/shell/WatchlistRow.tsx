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
 * The columns of a wide list: name, price line, price, change, next report, the two screens. None of them may depend on
 * what one row holds, or the rows lose their common columns: the last is as wide as its two links, the same in every row.
 */
const COLUMNS = '@[68rem]:grid @[68rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_5.5rem_4rem_11.5rem_auto] @[68rem]:gap-x-10';

/**
 * One company of the watchlist, between two thin lines. In a wide list it is one line, whose parts stand under those of
 * the row above. What stands
 * out in the chart is under the name, because most stocks have nothing there and a column of its own would be empty.
 * In a narrow list, which depends on the list and not on the screen, the row is two lines.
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
      <div className={`min-w-0 flex-1 py-4 @[68rem]:items-center @[68rem]:py-5 ${COLUMNS}`}>
        <div className="flex min-w-0 items-center gap-x-4 @[68rem]:contents">
          <span className="min-w-0 flex-1">
            <span dir="ltr" className="block text-[19px] leading-tight font-medium @lg:text-[21px] rtl:text-right">{name}</span>
            <span className="mt-1 flex flex-wrap gap-x-3 text-[13px]">
              <Ltr className="text-muted">{ticker}</Ltr>
              {setup && <Link href={setupPath(ticker)} className="font-medium text-setup hover:underline">{setupNames[setup]}</Link>}
            </span>
          </span>
          {/* The place is kept for a stock without a price line too. */}
          <span className="shrink-0 @max-xs:hidden"><Sparkline values={priceTrend} label={t.priceTrend} tone={toneOf(price?.change)} className="h-9 w-20 @lg:w-28 @[68rem]:w-full" /></span>
          <span className="min-w-[4.75rem] shrink-0 text-end @[68rem]:contents">
            <span className="block text-[17px] leading-tight font-medium"><Ltr>{formatValue(price?.value ?? null, 'perShare', price?.currency)}</Ltr></span>
            <span className="block text-[15px] font-semibold @[68rem]:text-[17px]">{price && <Ltr className={changeColour(price.change)}>{formatChange(price.change, 'pct')}</Ltr>}</span>
            {price && price.asOf !== pricesDay && <span className="block text-xs text-muted @[68rem]:hidden">{t.priceFrom(formatDay(price.asOf, lang))}</span>}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 @[68rem]:contents">
          <p className="min-w-0 text-sm text-muted">{nextReport && t.nextReport(formatDay(nextReport.date, lang), nextReport.estimated)}</p>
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
