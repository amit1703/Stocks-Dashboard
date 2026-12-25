'use client';

import type { JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { InterestingStock } from '@/src/technical/interesting';
import { SETUP_GROUPS } from '@/src/technical/setups';
import { setupPath } from '@/src/ui/shell/paths';
import { StockRow } from '@/src/ui/shell/StockRow';
import { useWatchlist, type Watchlist } from '@/src/ui/shell/useWatchlist';
import { changeColor } from './changeColor';
import { MiniChart } from './MiniChart';
import { SetupStory } from './SetupStory';
import { formatBarDate } from './time';
import { useInterestingCharts } from './useInterestingCharts';

const NAMED = 10;   // more stocks without prices than this are only counted

/** group: named on the row, for a list that is not of one group. */
function StockItem({ stock, complete, watchlist, group }: { stock: InterestingStock; complete: boolean; watchlist: Watchlist; group?: string }): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.shell.interesting;
  const { ticker, name, close, changePct, closes, guide, touches, events, oldPricesT } = stock;
  return (
    <StockRow
      href={setupPath(ticker)} ticker={ticker} name={name} watchlist={watchlist}
      chart={<MiniChart closes={closes} guide={guide} touches={touches} label={t.smallChart} />}
      figure={<Ltr>{formatValue(close, 'perShare', 'USD')}</Ltr>}
      figureNote={<Ltr className={changeColor(changePct)}>{formatChange(changePct === null ? null : changePct / 100, 'pct')}</Ltr>}
    >
      {group && <span className="mb-1 block text-sm font-medium text-setup">{group}</span>}
      <SetupStory events={events} complete={complete} />
      {oldPricesT !== null && <span className="mt-1 block text-sm text-warn">{t.oldPrices(formatBarDate(oldPricesT, '1d', lang))}</span>}
    </StockRow>
  );
}

/** Technical without a stock: the stocks whose chart shows something now, first those of the watchlist and then the other large ones. */
export function InterestingCharts(): JSX.Element {
  const lang = useLang();
  const { chart, shell: { interesting: t } } = useMessages().technical;
  const { found, failed } = useInterestingCharts();
  const watchlist = useWatchlist();
  const { asOf, waiting = 0, stocks: all = [], ownScanned = 0 } = found ?? {};
  const own = all.filter((stock) => stock.own).sort((a, b) => SETUP_GROUPS.indexOf(a.group) - SETUP_GROUPS.indexOf(b.group));
  return (
    <>
      <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">{t.title}</h1>
      <p className="mt-3 max-w-[60ch] text-muted">{t.intro}</p>
      {!failed && (!found || waiting > 0) && (
        <p role="status" className="mt-10 text-muted">{found ? t.progress(found.scanned, found.scanned + waiting) : t.loading}</p>
      )}
      {((failed && !found) || (found && !asOf && waiting === 0)) && <p role="alert" className="mt-10 text-warn">{chart.failed}</p>}
      {found && asOf && (
        <>
          {all.length === 0 && waiting === 0 && <p className="mt-10 text-lg">{t.none}</p>}
          {all.length > 0 && ownScanned > 0 && (
            <section aria-labelledby="group-own" className="mt-12">
              <h2 id="group-own" className="text-2xl font-semibold tracking-tight">{t.own}</h2>
              {own.length === 0 ? waiting === 0 && <p className="mt-1 text-muted">{t.noneOwn}</p> : (
                <ul className="-mx-4 mt-3">
                  {own.map((stock) => <StockItem key={stock.ticker} stock={stock} complete={asOf.complete} watchlist={watchlist} group={chart.setupNames[stock.group]} />)}
                </ul>
              )}
            </section>
          )}
          {SETUP_GROUPS.map((group) => {
            const stocks = all.filter((stock) => stock.group === group && !stock.own);
            return stocks.length > 0 && (
              <section key={group} aria-labelledby={`group-${group}`} className="mt-12">
                <h2 id={`group-${group}`} className="text-2xl font-semibold tracking-tight">{t.groups[group]}</h2>
                <p className="mt-1 max-w-[70ch] text-sm text-muted">{t.rules[group]}</p>
                <ul className="-mx-4 mt-3">
                  {stocks.map((stock) => <StockItem key={stock.ticker} stock={stock} complete={asOf.complete} watchlist={watchlist} />)}
                </ul>
              </section>
            );
          })}
          <p className="mt-14 text-sm text-muted">
            {t.checked(found.scanned)}{' '}
            {found.failed.length > 0 && <>{found.failed.length > NAMED ? t.missingMany(found.failed.length) : t.missing(found.failed.join(', '))}{' '}</>}
            {chart.source(found.sources.map((source) => chart.sources[source]).join(', '), formatBarDate(asOf.t, '1d', lang))}
            {!asOf.complete && ` · ${chart.sessionOpen}`}
          </p>
        </>
      )}
    </>
  );
}
