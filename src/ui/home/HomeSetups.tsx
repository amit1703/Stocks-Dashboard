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
import { LoadingRows } from '@/src/ui/shell/LoadingRows';
import { TRAIL_ROW, TrailList } from '@/src/ui/shell/TrailList';
import { HomePart, PartNote, ROW } from './HomePart';

const SHOWN = 3;

/** Only stocks that one chose or whose reports are strong. The other large stocks are on the Technical screen. */
export const topSetups = (stocks: InterestingStock[]): InterestingStock[] => inSetupOrder(stocks.filter(({ own, strong }) => own || strong)).slice(0, SHOWN);

export function HomeSetups({ className }: { className?: string }): JSX.Element {
  const lang = useLang();
  const { home, technical: { chart, shell: { interesting: t } } } = useMessages();
  const { found, failed } = useInterestingCharts();
  const { asOf, waiting = 0, strongWaiting = false } = found ?? {};
  const shown = topSetups(found?.stocks ?? []);
  const isDone = waiting === 0 && !strongWaiting;
  return (
    <HomePart id="setups" title={home.setups} more={{ name: home.setupsMore, href: '/technical' }} className={className}>
      {!failed && (!found || !isDone) && (
        <p role="status" className="border-t border-line py-4 text-muted">{found && waiting > 0 ? t.progress(found.scanned, found.scanned + waiting) : t.loading}</p>
      )}
      {!failed && !found && <LoadingRows rows={2} />}
      {((failed && !found) || (found && !asOf && waiting === 0)) && <PartNote alert>{chart.failed}</PartNote>}
      {asOf && (
        <>
          {shown.length === 0 && isDone && <PartNote>{home.noSetups}</PartNote>}
          <TrailList>
            {shown.map(({ ticker, name, own, group, events, closes, guide, touches }) => (
              <li key={ticker} className="border-t border-line">
                <Link href={setupPath(ticker)} {...TRAIL_ROW} className={`${ROW} items-start gap-x-5`}>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-2.5">
                      <Ltr className="text-[19px] leading-tight font-medium">{name}</Ltr>
                      <span className="text-[13px] font-semibold text-setup">{chart.setupNames[group]}</span>
                      {own && <span className="text-[13px] text-muted">{t.own}</span>}
                    </span>
                    <span className="mt-1 block text-[14.5px] leading-normal text-muted">{t.event(events[0], asOf.complete)}</span>
                  </span>
                  <span className="mt-0.5 h-13 w-24 shrink-0 sm:w-28"><MiniChart closes={closes} guide={guide} touches={touches} label={t.smallChart} /></span>
                </Link>
              </li>
            ))}
          </TrailList>
          {shown.length > 0 && <p className="border-t border-line pt-3 text-[13px] text-faint">{t.oldPrices(formatBarDate(asOf.t, '1d', lang))}</p>}
        </>
      )}
    </HomePart>
  );
}
