'use client';

import Link from 'next/link';
import { useEffect, useState, type JSX, type ReactNode } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { CheckedCompany, StrongCompanies as Checked } from '@/src/strength/types';
import { stockPath } from '@/src/ui/shell/paths';
import { SetupNeeded } from '@/src/ui/shell/SetupNeeded';
import { StockTile } from '@/src/ui/shell/StockTile';
import { MiniBars } from './MiniBars';

const Figure = ({ label, children }: { label: string; children: ReactNode }) => (
  <span className="min-w-0">
    <span className="block text-xs text-muted">{label}</span>
    <span className="mt-0.5 block font-medium">{children}</span>
  </span>
);

function CompanyItem({ company }: { company: CheckedCompany }): JSX.Element {
  const t = useMessages().strong;
  const { ticker, name, period, currency, growth, margin, freeCashFlow, netCash, revenueTrend, reasons, concerns } = company;
  return (
    <StockTile
      href={stockPath(ticker)} ticker={ticker} name={name}
      figure={<Ltr className="text-pos">{formatChange(growth, 'pct')}</Ltr>}
      note={<span className="text-muted">{t.growth}</span>}
    >
      <span className="my-4 block"><MiniBars values={revenueTrend} label={t.revenueTrend(period)} /></span>
      <span className="block">{t.why(reasons)}</span>
      {concerns.length > 0 && <span className="mt-1 block text-sm text-warn">{t.watch(concerns)}</span>}
      <span className="mt-4 grid grid-cols-3 gap-4">
        <Figure label={t.margins[margin.metric]}><Ltr>{formatValue(margin.value, 'percent')}</Ltr></Figure>
        <Figure label={t.freeCashFlow}><Ltr>{formatValue(freeCashFlow, 'currency', currency)}</Ltr></Figure>
        <Figure label={netCash !== null && netCash < 0 ? t.netDebt : t.netCash}>
          {netCash === null ? <span className="font-normal text-muted">{t.noDebtFigure}</span>
            : <Ltr>{formatValue(Math.abs(netCash), 'currency', currency)}</Ltr>}
        </Figure>
      </span>
    </StockTile>
  );
}

const frame = 'mx-auto max-w-[1760px] px-5 py-8 pb-24 sm:px-8 sm:py-12 xl:px-12';

/** Fundamentals without a stock: the large technology and AI companies whose latest results are strong. */
export function StrongCompanies(): JSX.Element {
  const t = useMessages().strong;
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
      <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">{t.title}</h1>
      <p className="mt-3 max-w-[60ch] text-muted">{t.intro}</p>
      {!checked && !problem && <p role="status" className="mt-10 text-muted">{t.loading}</p>}
      {problem && <p role="alert" className="mt-10 text-warn">{t.failed}</p>}
      {checked && (
        <>
          {checked.strong.length === 0 && <p className="mt-10 text-lg">{t.none}</p>}
          {checked.strong.length > 0 && (
            <ul className="mt-14 grid gap-x-16 gap-y-10 md:grid-cols-2 xl:grid-cols-3">
              {checked.strong.map((company) => <li key={company.ticker} className="min-w-0"><CompanyItem company={company} /></li>)}
            </ul>
          )}
          {checked.others.length > 0 && (
            <section aria-labelledby="not-listed" className="mt-16">
              <h2 id="not-listed" className="text-3xl font-semibold tracking-tight">{t.others}</h2>
              <ul className="mt-6 grid gap-x-16 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
                {checked.others.map(({ ticker, name, obstacles }) => (
                  <li key={ticker}>
                    <Link href={stockPath(ticker)} className="-mx-4 block rounded-2xl px-4 py-2 hover:bg-panel">
                      <Ltr className="block font-medium rtl:text-right">{name}</Ltr>
                      <span className="block text-sm text-muted">{t.whyNot(obstacles)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p className="mt-14 max-w-[80ch] text-sm text-muted">
            {t.rules} {t.checked(checked.strong.length + checked.others.length)}
            {checked.failed.length > 0 && <> {t.missing(checked.failed.join(', '))}</>}
          </p>
        </>
      )}
    </main>
  );
}
