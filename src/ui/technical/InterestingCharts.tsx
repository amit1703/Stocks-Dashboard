'use client';

import type { JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { inSetupOrder, type InterestingStock } from '@/src/technical/interesting';
import { SETUP_GROUPS } from '@/src/technical/setups';
import { setupPath } from '@/src/ui/shell/paths';
import { LoadingRows, LoadingTitle } from '@/src/ui/shell/LoadingRows';
import { StockRow } from '@/src/ui/shell/StockRow';
import { TrailList } from '@/src/ui/shell/TrailList';
import { LABEL, Sentence, TITLE } from '@/src/ui/shell/type';
import { useWatchlist, type Watchlist } from '@/src/ui/shell/useWatchlist';
import { changeColor } from './changeColor';
import { MiniChart } from './MiniChart';
import { SetupStory } from './SetupStory';
import { formatBarDate } from './time';
import { useInterestingCharts } from './useInterestingCharts';

const NAMED = 10;   // more stocks without prices than this are only counted

/** group: named on the row, for a list that is not of one group. isMarked: it says that the company is a strong one. */
function StockItem({ stock, complete, watchlist, group, isMarked = false }: {
  stock: InterestingStock; complete: boolean; watchlist: Watchlist; group?: string; isMarked?: boolean;
}): JSX.Element {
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
      {group && (
        <span className="mb-1 flex flex-wrap gap-x-3 text-sm font-medium text-setup">
          <span>{group}</span>
          {isMarked && <span className="text-pos">{t.strongMark}</span>}
        </span>
      )}
      <SetupStory events={events} complete={complete} />
      {oldPricesT !== null && <span className="mt-1 block text-sm text-warn">{t.oldPrices(formatBarDate(oldPricesT, '1d', lang))}</span>}
    </StockRow>
  );
}

/** Technical without a stock: the stocks whose chart shows something now, first those of the watchlist, then the strong companies, and the other large ones folded away. */
export function InterestingCharts(): JSX.Element {
  const lang = useLang();
  const { chart, shell: { interesting: t } } = useMessages().technical;
  const { found, failed } = useInterestingCharts();
  const watchlist = useWatchlist();
  const { asOf, waiting = 0, stocks: all = [], ownScanned = 0, strongChecked = 0, strongWaiting = false } = found ?? {};
  const ordered = inSetupOrder(all);
  const own = ordered.filter((stock) => stock.own);
  const strong = ordered.filter((stock) => stock.strong && !stock.own);
  const others = ordered.filter((stock) => !stock.own && !stock.strong);
  return (
    <>
      {/* The name of the screen is small, and the largest words say how many charts stand out. */}
      <p className={LABEL}>{t.title}</p>
      {/* Hidden while the first answer is on its way, so that one title does not replace another before the eyes. */}
      <div className="relative mt-2.5">
        {!found && !failed && <LoadingTitle />}
        <h1 className={`max-w-[22em] ${TITLE} lg:text-[48px] ${found || failed ? '' : 'invisible'}`}>
          {all.length > 0 ? <Sentence pieces={t.found(all.length, own.length)} /> : found && asOf && waiting === 0 ? t.none : t.title}
        </h1>
      </div>
      <p className="mt-4 max-w-[70ch] text-muted">{t.intro}</p>
      {!failed && (!found || waiting > 0) && (
        <p role="status" className="mt-10 text-muted">{found ? t.progress(found.scanned, found.scanned + waiting) : t.loading}</p>
      )}
      {!failed && !found && <LoadingRows className="mt-6 border-b border-line" />}
      {((failed && !found) || (found && !asOf && waiting === 0)) && <p role="alert" className="mt-10 text-warn">{chart.failed}</p>}
      {found && asOf && (
        <>
          {all.length > 0 && ownScanned > 0 && (
            <section aria-labelledby="group-own" className="mt-12">
              <h2 id="group-own" className={LABEL}>{t.own}</h2>
              {own.length === 0 ? waiting === 0 && <p className="mt-1 text-muted">{t.noneOwn}</p> : (
                <TrailList className="mt-3 border-b border-line">
                  {own.map((stock) => <StockItem key={stock.ticker} stock={stock} complete={asOf.complete} watchlist={watchlist} group={chart.setupNames[stock.group]} isMarked={stock.strong} />)}
                </TrailList>
              )}
            </section>
          )}
          {all.length > 0 && (strongChecked > 0 || strongWaiting) && (
            <section aria-labelledby="group-strong" className="mt-12">
              <h2 id="group-strong" className={LABEL}>{t.strong}</h2>
              <p className="mt-1 max-w-[70ch] text-sm text-muted">{t.strongRule}</p>
              {strongWaiting && <p role="status" className="mt-2 text-muted">{t.readingReports}</p>}
              {strong.length === 0 ? !strongWaiting && waiting === 0 && <p className="mt-2 text-muted">{t.noneStrong(own.some((stock) => stock.strong))}</p> : (
                <TrailList className="mt-3 border-b border-line">
                  {strong.map((stock) => <StockItem key={stock.ticker} stock={stock} complete={asOf.complete} watchlist={watchlist} group={chart.setupNames[stock.group]} />)}
                </TrailList>
              )}
            </section>
          )}
          {others.length > 0 && (
            <details className="mt-12">
              <summary className="w-fit cursor-pointer py-2 text-muted hover:text-text">
                <h2 className="ms-1 inline">{t.others(others.length)}</h2>
              </summary>
              {SETUP_GROUPS.map((group) => {
                const stocks = others.filter((stock) => stock.group === group);
                return stocks.length > 0 && (
                  <section key={group} aria-labelledby={`group-${group}`} className="mt-8">
                    <h3 id={`group-${group}`} className="text-lg font-medium">{t.groups[group]}</h3>
                    <p className="mt-1 max-w-[70ch] text-sm text-muted">{t.rules[group]}</p>
                    <TrailList className="mt-3 border-b border-line">
                      {stocks.map((stock) => <StockItem key={stock.ticker} stock={stock} complete={asOf.complete} watchlist={watchlist} />)}
                    </TrailList>
                  </section>
                );
              })}
            </details>
          )}
          <p className="mt-14 text-[13px] text-faint">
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
