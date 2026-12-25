'use client';

import Link from 'next/link';
import { useEffect, useState, type JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { InterestingCharts, InterestingStock } from '@/src/technical/interesting';
import { SETUP_GROUPS } from '@/src/technical/setups';
import { technicalPath } from '@/src/ui/shell/paths';
import { MiniChart } from '@/src/ui/technical/MiniChart';
import { fetchInterestingCharts } from '@/src/ui/technical/technicalApi';
import { formatBarDate } from '@/src/ui/technical/time';
import { useTechSettings } from '@/src/ui/technical/useTechSettings';
import { HomePart } from './HomePart';

const SHOWN = 3;

/** The first ones of the Technical screen, in its order: breakouts, then those close to one, and so on. */
export const topSetups = (stocks: InterestingStock[]): InterestingStock[] =>
  [...stocks].sort((a, b) => SETUP_GROUPS.indexOf(a.group) - SETUP_GROUPS.indexOf(b.group)).slice(0, SHOWN);

export function HomeSetups(): JSX.Element {
  const lang = useLang();
  const { home, technical: { chart, shell: { interesting: t } } } = useMessages();
  const [settings] = useTechSettings();
  const [charts, setCharts] = useState<InterestingCharts | null>(null);
  const [failed, setFailed] = useState(false);
  const strength = settings?.pivotStrength;

  useEffect(() => {
    if (!strength) return;
    let current = true;
    fetchInterestingCharts(strength).then(
      (found) => { if (current) setCharts(found); },
      () => { if (current) setFailed(true); },
    );
    return () => { current = false; };
  }, [strength]);

  const { asOf, stocks = [] } = charts ?? {};
  return (
    <HomePart id="setups" title={home.setups} more={{ name: home.setupsMore, href: '/technical' }}>
      {!charts && !failed && <p role="status" className="py-4 text-muted">{t.loading}</p>}
      {(failed || (charts && !asOf)) && <p role="alert" className="py-4 text-warn">{chart.failed}</p>}
      {asOf && (
        <>
          {stocks.length === 0 && <p className="py-4 text-muted">{t.none}</p>}
          <ul className="-mx-4 mt-2">
            {topSetups(stocks).map(({ ticker, name, group, events, closes, guide, touches }) => (
              <li key={ticker}>
                <Link href={technicalPath(ticker)} className="flex items-center gap-x-6 rounded-3xl px-4 py-3 hover:bg-panel">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline gap-x-3">
                      <Ltr className="text-xl leading-tight font-medium">{name}</Ltr>
                      <span className="text-sm text-muted">{t.groups[group]}</span>
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed">{t.event(events[0], asOf.complete)}</span>
                  </span>
                  <span className="h-12 w-24 shrink-0 sm:w-36"><MiniChart closes={closes} guide={guide} touches={touches} label={t.smallChart} /></span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted">{t.oldPrices(formatBarDate(asOf.t, '1d', lang))}</p>
        </>
      )}
    </HomePart>
  );
}
