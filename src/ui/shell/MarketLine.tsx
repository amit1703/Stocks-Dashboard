'use client';

import { useEffect, useState, type JSX } from 'react';
import { formatChange } from '@/src/contract/format';
import type { MarketIndex } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';

const VALUE = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** How the large indexes moved on the last trading day, in one line. */
export function MarketLine(): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const [indexes, setIndexes] = useState<MarketIndex[] | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/market')
      .then((response) => (response.ok ? response.json() : []), () => [])
      .then((list: MarketIndex[]) => { if (active) setIndexes(list); });
    return () => { active = false; };
  }, []);

  return (
    <section aria-label={t.marketTitle} className="flex min-h-7 flex-wrap items-baseline gap-x-8 gap-y-1">
      {indexes?.length === 0 && <p className="text-muted">{t.marketFailed}</p>}
      {indexes?.map(({ id, value, change }) => (
        <p key={id} className="flex items-baseline gap-x-2">
          <span className="font-medium"><bdi>{t.marketIndexes[id]}</bdi></span>
          <Ltr className="text-muted">{VALUE.format(value)}</Ltr>
          <Ltr className={!change ? 'text-muted' : change > 0 ? 'text-pos' : 'text-neg'}>{formatChange(change, 'pct')}</Ltr>
        </p>
      ))}
      {indexes && indexes.length > 0 && <p className="text-sm text-muted">{formatDay(indexes[0].asOf, lang)}</p>}
    </section>
  );
}
