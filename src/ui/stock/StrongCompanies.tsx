'use client';

import Link from 'next/link';
import { useEffect, useState, type JSX, type ReactNode } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { CheckedCompany, StrongCompanies as Checked } from '@/src/strength/types';
import { useInterestingCharts } from '@/src/ui/technical/useInterestingCharts';
import { LoadingRows } from '@/src/ui/shell/LoadingRows';
import { stockPath } from '@/src/ui/shell/paths';
import { SetupNeeded } from '@/src/ui/shell/SetupNeeded';
import { StockRow } from '@/src/ui/shell/StockRow';
import { TRAIL_ROW, TrailList } from '@/src/ui/shell/TrailList';
import { TITLE } from '@/src/ui/shell/type';
import { useWatchlist, type Watchlist } from '@/src/ui/shell/useWatchlist';
import { MiniBars } from './MiniBars';

/** setup: what its chart shows now, in a few words. */
function CompanyItem({ company, watchlist, setup }: { company: CheckedCompany; watchlist: Watchlist; setup?: string }): JSX.Element {
  const t = useMessages().strong;
  const { ticker, name, period, growth, revenueTrend, margin, freeCashFlow, cash, netCash, currency, concerns } = company;
  const figures = [
    { label: t.margins[margin.metric], value: formatValue(margin.value, 'percent'), isOther: margin.metric !== 'operatingMargin' },
    { label: t.freeCashFlow, value: formatValue(freeCashFlow, 'currency', currency) },
    netCash === null && cash !== null ? { label: t.cashOnly, value: formatValue(cash, 'currency', currency) }
      : { label: t.netCash, value: formatValue(netCash, 'currency', currency) },
  ];
  return (
    <StockRow
      href={stockPath(ticker)} ticker={ticker} name={name} watchlist={watchlist}
      chart={<MiniBars values={revenueTrend} label={t.revenueTrend(period)} />}
      figure={<Ltr>{formatChange(growth, 'pct')}</Ltr>}
      figureNote={<span className="text-muted">{t.growth}</span>}
    >
      <span className="grid grid-cols-3 gap-x-4">
        {figures.map(({ label, value, isOther }) => (
          <span key={label}>
            <span className="block text-lg leading-tight"><Ltr>{value}</Ltr></span>
            <span className={`block text-xs ${isOther ? 'text-warn' : 'text-muted'}`}>{label}</span>
          </span>
        ))}
      </span>
      {setup && <span className="mt-2 block text-sm font-medium text-setup">{t.onChart(setup)}</span>}
      {concerns.length > 0 && <span className="mt-2 block text-sm text-muted">{t.watch(concerns)}</span>}
    </StockRow>
  );
}

/** Text that is there for whoever asks, and stays out of the way of the list. */
const Details = ({ title, children }: { title: string; children: ReactNode }) => (
  <details>
    <summary className="w-fit cursor-pointer py-2 text-muted hover:text-text">{title}</summary>
    {children}
  </details>
);

const frame = 'mx-auto max-w-[1296px] px-5 py-8 pb-24 sm:px-8 sm:py-12 xl:px-12';

/** Fundamentals without a stock: the large technology and AI companies whose latest results are strong. */
export function StrongCompanies(): JSX.Element {
  const { strong: t, technical: { chart: { setupNames } } } = useMessages();
  const watchlist = useWatchlist();
  const { found: charts } = useInterestingCharts();
  const setups = new Map(charts?.stocks.map(({ ticker, group }) => [ticker, setupNames[group]]));
  const [checked, setChecked] = useState<Checked | null>(null);
  const [problem, setProblem] = useState<'setup' | 'failed' | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const response = await fetch('/api/strong-companies');
        const body = await response.json();
        if (!active) return;
        if (response.ok) setChecked(body);
        else setProblem(body.error === 'sec_contact_missing' ? 'setup' : 'failed');
      } catch {
        if (active) setProblem('failed');
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  if (problem === 'setup') return <SetupNeeded />;
  return (
    <main className={frame}>
      <h1 className={`max-w-[22em] ${TITLE} lg:text-[48px]`}>{t.title}</h1>
      <p className="mt-4 max-w-[70ch] text-muted">{t.intro}</p>
      {!checked && !problem && <p role="status" className="mt-10 text-muted">{t.loading}</p>}
      {!checked && !problem && <LoadingRows className="mt-6 border-b border-line" />}
      {problem && <p role="alert" className="mt-10 text-warn">{t.failed}</p>}
      {checked && (
        <>
          {checked.strong.length === 0 && <p className="mt-10 text-lg">{t.none}</p>}
          {checked.strong.length > 0 && (
            <TrailList className="mt-10 border-b border-line">
              {checked.strong.map((company) => <CompanyItem key={company.ticker} company={company} watchlist={watchlist} setup={setups.get(company.ticker)} />)}
            </TrailList>
          )}
          <div className="mt-12 space-y-2">
            {checked.others.length > 0 && (
              <Details title={t.others(checked.others.length)}>
                <TrailList className="mt-2 mb-6 border-b border-line">
                  {checked.others.map(({ ticker, name, obstacles }) => (
                    <li key={ticker}>
                      <Link href={stockPath(ticker)} {...TRAIL_ROW} className="flex flex-wrap gap-x-6 rounded-xl px-4 py-2">
                        <Ltr className="w-44 font-medium rtl:text-right">{name}</Ltr>
                        <span className="text-muted">{t.whyNot(obstacles)}</span>
                      </Link>
                    </li>
                  ))}
                </TrailList>
              </Details>
            )}
            <Details title={t.rulesTitle}><p className="mt-2 max-w-[80ch] text-muted">{t.rules}</p></Details>
          </div>
          <p className="mt-8 text-sm text-muted">
            {t.checked(checked.strong.length + checked.others.length)}
            {checked.failed.length > 0 && <> {t.missing(checked.failed.join(', '))}</>}
          </p>
        </>
      )}
    </main>
  );
}
