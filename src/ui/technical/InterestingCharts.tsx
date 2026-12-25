'use client';

import { useEffect, useState, type JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { InterestingCharts as Found, InterestingStock } from '@/src/technical/interesting';
import { SETUP_GROUPS } from '@/src/technical/setups';
import { technicalPath } from '@/src/ui/shell/paths';
import { StockRow } from '@/src/ui/shell/StockRow';
import { useWatchlist, type Watchlist } from '@/src/ui/shell/useWatchlist';
import { changeColor } from './changeColor';
import { MiniChart } from './MiniChart';
import { SetupStory } from './SetupStory';
import { fetchInterestingCharts } from './technicalApi';
import { formatBarDate } from './time';
import { useTechSettings } from './useTechSettings';

function StockItem({ stock, complete, watchlist }: { stock: InterestingStock; complete: boolean; watchlist: Watchlist }): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.shell.interesting;
  const { ticker, name, close, changePct, closes, guide, touches, events, oldPricesT } = stock;
  return (
    <StockRow
      href={technicalPath(ticker)} ticker={ticker} name={name} watchlist={watchlist}
      chart={<MiniChart closes={closes} guide={guide} touches={touches} label={t.smallChart} />}
      figure={<Ltr>{formatValue(close, 'perShare', 'USD')}</Ltr>}
      figureNote={<Ltr className={changeColor(changePct)}>{formatChange(changePct === null ? null : changePct / 100, 'pct')}</Ltr>}
    >
      <SetupStory events={events} complete={complete} />
      {oldPricesT !== null && <span className="mt-1 block text-sm text-warn">{t.oldPrices(formatBarDate(oldPricesT, '1d', lang))}</span>}
    </StockRow>
  );
}

/** Technical without a stock: the large stocks whose chart shows something now. */
export function InterestingCharts(): JSX.Element {
  const lang = useLang();
  const { chart, shell: { interesting: t } } = useMessages().technical;
  const [settings] = useTechSettings();
  const watchlist = useWatchlist();
  const [found, setFound] = useState<Found | null>(null);
  const [failed, setFailed] = useState(false);
  const strength = settings?.pivotStrength;

  useEffect(() => {
    if (!strength) return;
    let active = true;
    fetchInterestingCharts(strength).then(
      (result) => { if (active) setFound(result); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [strength]);

  const { asOf } = found ?? {};
  return (
    <>
      <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">{t.title}</h1>
      <p className="mt-3 max-w-[60ch] text-muted">{t.intro}</p>
      {!found && !failed && <p role="status" className="mt-10 text-muted">{t.loading}</p>}
      {(failed || (found && !asOf)) && <p role="alert" className="mt-10 text-warn">{chart.failed}</p>}
      {found && asOf && (
        <>
          {found.stocks.length === 0 && <p className="mt-10 text-lg">{t.none}</p>}
          {SETUP_GROUPS.map((group) => {
            const stocks = found.stocks.filter((stock) => stock.group === group);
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
            {found.failed.length > 0 && <>{t.missing(found.failed.join(', '))}{' '}</>}
            {chart.source(found.sources.map((source) => chart.sources[source]).join(', '), formatBarDate(asOf.t, '1d', lang))}
            {!asOf.complete && ` · ${chart.sessionOpen}`}
          </p>
        </>
      )}
    </>
  );
}
