import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import type { WatchlistItem } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { stockPath, technicalPath } from '@/src/ui/shell/paths';
import { Sparkline, toneOf } from '@/src/ui/shell/Sparkline';
import { TRAIL_ROW, TrailList } from '@/src/ui/shell/TrailList';
import { HomePart, PartLoading, PartNote, ROW } from './HomePart';
import { daysUntil, isOfToday, movesOf, nearReports, SOON } from './today';

const SHOWN = 3;

interface Props { items: WatchlistItem[] | null; updating: boolean; error: 'list' | 'prices' | null; }

/** Those that moved most on the newest day, up or down. A price from an earlier day says nothing about it. */
export function biggestMoves(items: WatchlistItem[]): WatchlistItem[] {
  const size = ({ price }: WatchlistItem) => Math.abs(price?.change ?? 0);
  return movesOf(items).sort((a, b) => size(b) - size(a)).slice(0, SHOWN);
}

/** What stands in place of the rows: why there are none. */
function Empty({ items, updating, error }: Props): JSX.Element {
  const t = useMessages();
  if (error === 'list') return <PartNote alert>{t.watchlistFailed}</PartNote>;
  if (!items || (items.length > 0 && updating)) return <PartLoading>{t.loading}</PartLoading>;
  return <PartNote>{items.length === 0 ? t.watchlistEmpty : t.home.noMovers}</PartNote>;
}

function Row({ href, item: { ticker, name }, middle, children }: { href: string; item: WatchlistItem; middle?: ReactNode; children: ReactNode }): JSX.Element {
  return (
    <li className="border-t border-line">
      <Link href={href} {...TRAIL_ROW} className={`${ROW} items-center`}>
        <span className="min-w-0 flex-1">
          <Ltr className="block text-[19px] leading-tight font-medium rtl:text-right">{name}</Ltr>
          {name !== ticker && <Ltr className="mt-0.5 block text-[13px] text-muted rtl:text-right">{ticker}</Ltr>}
        </span>
        {middle}
        <span className="min-w-19 shrink-0 text-end">{children}</span>
      </Link>
    </li>
  );
}

export function Movers(props: Props): JSX.Element {
  const t = useMessages();
  const movers = biggestMoves(props.items ?? []);
  return (
    <HomePart id="movers" title={t.home.movers(isOfToday(props.items ?? []))} more={{ name: t.home.moversMore, href: '/watchlist' }}>
      {movers.length === 0 ? <Empty {...props} /> : (
        <TrailList>
          {movers.map((item) => {
            const { value, change, currency } = item.price!;
            return (
              <Row
                key={item.ticker} href={technicalPath(item.ticker)} item={item}
                middle={<Sparkline values={item.priceTrend} label={t.priceTrend} tone={toneOf(change)} className="h-[30px] w-20" />}
              >
                <Ltr className={`block text-lg leading-tight font-semibold rtl:text-left ${change! > 0 ? 'text-pos' : 'text-neg'}`}>{formatChange(change, 'pct')}</Ltr>
                <Ltr className="mt-0.5 block text-[13px] text-muted rtl:text-left">{formatValue(value, 'perShare', currency)}</Ltr>
              </Row>
            );
          })}
        </TrailList>
      )}
      {props.error === 'prices' && <p role="alert" className="mt-2 text-sm text-warn">{t.watchlistPricesFailed}</p>}
    </HomePart>
  );
}

/** The reports of the coming two weeks. Without any the part is missing, and the top of the page names the next one. */
export function Reports({ items }: { items: WatchlistItem[] }): JSX.Element | null {
  const lang = useLang();
  const t = useMessages();
  const reports = nearReports(items).slice(0, SHOWN);
  if (reports.length === 0) return null;
  return (
    <HomePart id="reports" title={t.home.reports} more={{ name: t.home.moversMore, href: '/watchlist' }}>
      <TrailList>
        {reports.map((item) => {
          const { date, estimated } = item.nextReport!;
          const day = formatDay(date, lang);
          const days = daysUntil(date);
          return (
            <Row key={item.ticker} href={stockPath(item.ticker)} item={item}>
              <span className="block text-[17px] leading-tight font-medium">{estimated ? t.home.around(day) : day}</span>
              {/* A report within a week is the one to notice. */}
              <span className={`mt-0.5 block text-[13px] ${days <= SOON ? 'text-text' : 'text-muted'}`}>{t.home.inDays(days)}</span>
            </Row>
          );
        })}
      </TrailList>
    </HomePart>
  );
}
