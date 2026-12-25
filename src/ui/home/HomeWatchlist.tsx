import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import type { WatchlistItem } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { stockPath, technicalPath } from '@/src/ui/shell/paths';
import { Sparkline } from '@/src/ui/shell/Sparkline';
import { HomePart } from './HomePart';
import { daysUntil, movesOf, SOON } from './today';

const SHOWN = 3;

interface Props { items: WatchlistItem[] | null; updating: boolean; error: 'list' | 'prices' | null; }

/** Those that moved most on the newest day, up or down. A price from an earlier day says nothing about it. */
export function biggestMoves(items: WatchlistItem[]): WatchlistItem[] {
  const size = ({ price }: WatchlistItem) => Math.abs(price?.change ?? 0);
  return movesOf(items).sort((a, b) => size(b) - size(a)).slice(0, SHOWN);
}

export const nextReports = (items: WatchlistItem[]): WatchlistItem[] =>
  items.filter((item) => item.nextReport).sort((a, b) => a.nextReport!.date.localeCompare(b.nextReport!.date)).slice(0, SHOWN);

/** What stands in place of the rows: why there are none. */
function Empty({ items, updating, error, none }: Props & { none: string }): JSX.Element {
  const t = useMessages();
  if (error === 'list') return <p role="alert" className="py-4 text-warn">{t.watchlistFailed}</p>;
  if (!items || (items.length > 0 && updating)) return <p className="py-4 text-muted">{t.loading}</p>;
  return <p className="py-4 text-muted">{items.length === 0 ? t.watchlistEmpty : none}</p>;
}

function Row({ href, item: { ticker, name }, middle, children }: { href: string; item: WatchlistItem; middle?: ReactNode; children: ReactNode }): JSX.Element {
  return (
    <li>
      <Link href={href} className="flex min-h-20 items-center gap-x-6 rounded-3xl px-4 py-3 hover:bg-panel">
        <span className="min-w-0 flex-1">
          <Ltr className="block truncate text-xl leading-tight font-medium rtl:text-right">{name}</Ltr>
          {name !== ticker && <Ltr className="block text-sm text-muted rtl:text-right">{ticker}</Ltr>}
        </span>
        {middle}
        <span className="min-w-24 shrink-0 text-end">{children}</span>
      </Link>
    </li>
  );
}

export function Movers(props: Props): JSX.Element {
  const t = useMessages();
  const movers = biggestMoves(props.items ?? []);
  return (
    <HomePart id="movers" tint="blue" title={t.home.movers} more={{ name: t.home.moversMore, href: '/watchlist' }}>
      {movers.length === 0 ? <Empty {...props} none={t.home.noMovers} /> : (
        <ul className="-mx-4 mt-2">
          {movers.map((item) => (
            <Row
              key={item.ticker} href={technicalPath(item.ticker)} item={item}
              middle={<span className="hidden sm:block"><Sparkline values={item.priceTrend} label={t.priceTrend} /></span>}
            >
              <Ltr className={`inline-block rounded-full px-3 py-0.5 text-lg font-medium ${item.price!.change! > 0 ? 'bg-pos/15 text-pos' : 'bg-neg/15 text-neg'}`}>{formatChange(item.price!.change, 'pct')}</Ltr>
              <Ltr className="mt-1 block pe-3 text-sm text-muted rtl:text-left">{formatValue(item.price!.value, 'perShare', item.price!.currency)}</Ltr>
            </Row>
          ))}
        </ul>
      )}
      {props.error === 'prices' && <p role="alert" className="mt-2 text-sm text-warn">{t.watchlistPricesFailed}</p>}
    </HomePart>
  );
}

export function Reports(props: Props): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const reports = nextReports(props.items ?? []);
  return (
    <HomePart id="reports" tint="amber" title={t.home.reports} more={{ name: t.home.moversMore, href: '/watchlist' }}>
      {reports.length === 0 ? <Empty {...props} none={t.home.noReports} /> : (
        <ul className="-mx-4 mt-2">
          {reports.map((item) => {
            const { date, estimated } = item.nextReport!;
            const day = formatDay(date, lang);
            const days = daysUntil(date);
            return (
              <Row key={item.ticker} href={stockPath(item.ticker)} item={item}>
                <span className="block text-xl leading-tight font-medium">{estimated ? t.home.around(day) : day}</span>
                <span className={`block text-sm ${days <= SOON ? 'text-amber' : 'text-muted'}`}>{t.home.inDays(days)}</span>
              </Row>
            );
          })}
        </ul>
      )}
    </HomePart>
  );
}
