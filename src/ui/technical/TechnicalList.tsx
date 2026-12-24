'use client';

import Link from 'next/link';
import { useEffect, useState, type JSX, type ReactNode } from 'react';
import { formatChange, formatValue } from '@/src/contract/format';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { TechnicalRow, TrendState } from '@/src/technical/types';
import { technicalPath } from '@/src/ui/shell/paths';

const TREND_COLOUR: Record<TrendState, string> = { up: 'text-pos', down: 'text-neg', sideways: 'text-muted' };

const signColour = (value: number | null) => (!value ? 'text-muted' : value > 0 ? 'text-pos' : 'text-neg');

/** The rows hold percentages as they are read, 12.3 for 12.3%. */
const percent = (value: number | null) => formatChange(value === null ? null : value / 100, 'pct');

async function fetchRows(): Promise<TechnicalRow[]> {
  const response = await fetch('/api/technical/watchlist');
  if (!response.ok) throw new Error(`Technical list request failed with status ${response.status}`);
  return response.json();
}

/** One figure of a row over its label. */
function Figure({ label, className, children }: { label: string; className: string; children: ReactNode }): JSX.Element {
  return (
    <span className={className}>
      <span className="block text-xl font-medium">{children}</span>
      <span className="block text-xs text-muted">{label}</span>
    </span>
  );
}

export function TechnicalList(): JSX.Element {
  const t = useMessages();
  const { list, trends } = t.technical.shell;
  const [rows, setRows] = useState<TechnicalRow[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchRows().then(
      (found) => { if (active) setRows(found); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, []);

  const trend = (state: TrendState | null) => (state
    ? <span className={TREND_COLOUR[state]}>{trends[state]}</span>
    : <Ltr className="text-muted">{formatValue(null, 'ratio')}</Ltr>);

  if (failed) return <p role="alert" className="py-4 text-warn">{t.watchlistFailed}</p>;
  if (!rows) return <p className="py-6 text-muted">{t.loading}</p>;
  if (rows.length === 0) return <p className="py-6 text-lg">{t.watchlistEmpty}</p>;
  return (
    <ul className="-mx-4">
      {rows.map((row) => (
        <li key={row.ticker} className="rounded-3xl px-4 hover:bg-panel">
          {/* A phone shows the ticker over the price, the day change and the long trend. */}
          <Link href={technicalPath(row.ticker)} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-6">
            <span className="min-w-0 basis-full lg:flex-1 lg:basis-56">
              <Ltr className="block text-2xl leading-tight font-medium rtl:text-right">{row.ticker}</Ltr>
              <Ltr className="mt-0.5 hidden truncate text-sm text-muted sm:block rtl:text-right">{row.name}</Ltr>
            </span>
            <Figure label={t.price} className="flex-1 lg:w-28 lg:flex-none lg:text-end">
              <Ltr>{formatValue(row.close, 'perShare', 'USD')}</Ltr>
            </Figure>
            <Figure label={list.dayChange} className="flex-1 lg:w-28 lg:flex-none lg:text-end">
              <Ltr className={signColour(row.changePct)}>{percent(row.changePct)}</Ltr>
            </Figure>
            <Figure label={list.fromSma200d} className="hidden flex-1 sm:block lg:w-44 lg:flex-none lg:text-end">
              <Ltr className={signColour(row.pctFromSma200d)}>{percent(row.pctFromSma200d)}</Ltr>
            </Figure>
            <Figure label={list.trendShort} className="hidden flex-1 sm:block lg:w-28 lg:flex-none lg:text-end">{trend(row.trendShort)}</Figure>
            <Figure label={list.trendLong} className="flex-1 lg:w-28 lg:flex-none lg:text-end">{trend(row.trendLong)}</Figure>
            <Figure label="CCI" className="hidden flex-1 sm:block lg:w-20 lg:flex-none lg:text-end">
              <Ltr className={row.cci === null ? 'text-muted' : undefined}>{row.cci === null ? formatValue(null, 'ratio') : row.cci.toFixed(0)}</Ltr>
            </Figure>
          </Link>
        </li>
      ))}
    </ul>
  );
}
