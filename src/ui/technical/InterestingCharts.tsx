'use client';

import Link from 'next/link';
import { useEffect, useState, type JSX } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { InterestingCharts as Found, InterestingStock } from '@/src/technical/interesting';
import { SETUP_GROUPS } from '@/src/technical/setups';
import { technicalPath } from '@/src/ui/shell/paths';
import { changeColor } from './changeColor';
import { MiniChart } from './MiniChart';
import { fetchInterestingCharts } from './technicalApi';
import { formatBarDate } from './time';
import { useTechSettings } from './useTechSettings';

function StockItem({ stock, complete }: { stock: InterestingStock; complete: boolean }): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.shell.interesting;
  const { ticker, name, close, changePct, closes, guide, events, oldPricesT } = stock;
  return (
    <Link href={technicalPath(ticker)} className="-mx-4 block rounded-3xl p-4 hover:bg-panel">
      <span className="flex items-start justify-between gap-4">
        <span className="min-w-0">
          <Ltr className="block text-2xl leading-tight font-medium rtl:text-right">{ticker}</Ltr>
          {name !== ticker && <Ltr className="block truncate text-sm text-muted rtl:text-right">{name}</Ltr>}
        </span>
        <span className="shrink-0 text-end">
          <Ltr className="block text-xl leading-tight font-medium">{formatValue(close, 'perShare', 'USD')}</Ltr>
          <Ltr className={`block text-sm ${changeColor(changePct)}`}>{formatChange(changePct === null ? null : changePct / 100, 'pct')}</Ltr>
        </span>
      </span>
      <span className="my-4 block"><MiniChart closes={closes} guide={guide} label={t.smallChart} /></span>
      {events.map((event, i) => (
        <span key={i} className={`block ${i === 0 ? '' : 'mt-1 text-sm text-muted'}`}>{t.event(event, complete)}</span>
      ))}
      {oldPricesT !== null && <span className="mt-1 block text-sm text-warn">{t.oldPrices(formatBarDate(oldPricesT, '1d', lang))}</span>}
    </Link>
  );
}

/** Technical without a stock: the large stocks whose chart shows something now. */
export function InterestingCharts(): JSX.Element {
  const lang = useLang();
  const { chart, shell: { interesting: t } } = useMessages().technical;
  const [settings] = useTechSettings();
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
              <section key={group} aria-labelledby={`group-${group}`} className="mt-14">
                <h2 id={`group-${group}`} className="text-3xl font-semibold tracking-tight">{t.groups[group]}</h2>
                <ul className="mt-6 grid gap-x-16 gap-y-10 md:grid-cols-2 xl:grid-cols-3">
                  {stocks.map((stock) => <li key={stock.ticker} className="min-w-0"><StockItem stock={stock} complete={asOf.complete} /></li>)}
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
