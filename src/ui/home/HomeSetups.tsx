'use client';

import Link from 'next/link';
import type { JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { inSetupOrder, type InterestingStock } from '@/src/technical/interesting';
import { setupPath } from '@/src/ui/shell/paths';
import { MiniChart } from '@/src/ui/technical/MiniChart';
import { formatBarDate } from '@/src/ui/technical/time';
import { useInterestingCharts } from '@/src/ui/technical/useInterestingCharts';
import { HomePart } from './HomePart';

const SHOWN = 3;

/** Only stocks that one chose or whose reports are strong. The other large stocks are on the Technical screen. */
export const topSetups = (stocks: InterestingStock[]): InterestingStock[] => inSetupOrder(stocks.filter(({ own, strong }) => own || strong)).slice(0, SHOWN);

export function HomeSetups(): JSX.Element {
  const lang = useLang();
  const { home, technical: { chart, shell: { interesting: t } } } = useMessages();
  const { found, failed } = useInterestingCharts();
  const { asOf, waiting = 0, strongWaiting = false } = found ?? {};
  const shown = topSetups(found?.stocks ?? []);
  const isDone = waiting === 0 && !strongWaiting;
  return (
    <HomePart id="setups" tint="teal" title={home.setups} more={{ name: home.setupsMore, href: '/technical' }}>
      {!failed && (!found || !isDone) && (
        <p role="status" className="py-4 text-muted">{found && waiting > 0 ? t.progress(found.scanned, found.scanned + waiting) : t.loading}</p>
      )}
      {((failed && !found) || (found && !asOf && waiting === 0)) && <p role="alert" className="py-4 text-warn">{chart.failed}</p>}
      {asOf && (
        <>
          {shown.length === 0 && isDone && <p className="py-4 text-muted">{home.noSetups}</p>}
          <ul className="-mx-4 mt-2">
            {shown.map(({ ticker, name, own, group, events, closes, guide, touches }) => (
              <li key={ticker}>
                <Link href={setupPath(ticker)} className="flex items-center gap-x-6 rounded-3xl px-4 py-3 hover:bg-panel">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-3">
                      <Ltr className="text-xl leading-tight font-medium">{name}</Ltr>
                      <span className="text-sm text-teal">{chart.setupNames[group]}</span>
                      {own && <span className="text-sm text-muted">{t.own}</span>}
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed">{t.event(events[0], asOf.complete)}</span>
                  </span>
                  <span className="h-12 w-24 shrink-0 sm:w-36"><MiniChart closes={closes} guide={guide} touches={touches} label={t.smallChart} /></span>
                </Link>
              </li>
            ))}
          </ul>
          {shown.length > 0 && <p className="mt-2 text-sm text-muted">{t.oldPrices(formatBarDate(asOf.t, '1d', lang))}</p>}
        </>
      )}
    </HomePart>
  );
}
