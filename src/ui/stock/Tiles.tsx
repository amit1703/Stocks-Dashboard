'use client';

import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import type { Period, Tile } from '@/src/contract/types';
import { calendarLabel, metricLabel } from '@/src/i18n/labels';
import { useLang } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { ChangeBadge } from './ChangeBadge';

export function Tiles({ tiles, periods, currency }: { tiles: Tile[]; periods: Period[]; currency: string }): JSX.Element {
  const lang = useLang();
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:flex lg:gap-x-0">
      {tiles.map((tile) => {
        const period = periods.find((p) => p.key === tile.period);
        const isAnnual = period?.fiscalQuarter === null;
        return (
          <div
            key={tile.id}
            data-testid={`tile-${tile.id}`}
            className="flex min-w-0 flex-col gap-1 lg:flex-1 lg:border-s lg:border-panel-border lg:ps-6 lg:first:border-s-0 lg:first:ps-0 xl:ps-8"
          >
            <div className="text-sm text-muted">{metricLabel(tile.metric, lang)}</div>
            <div className="text-[1.75rem] font-semibold leading-tight [font-variant-numeric:proportional-nums]">
              <Ltr>{formatValue(tile.value, tile.unit, currency)}</Ltr>
            </div>
            <div className="flex flex-col gap-0.5">
              {!isAnnual && <ChangeBadge label="QoQ" change={tile.qoq} changeUnit={tile.changeUnit} />}
              <ChangeBadge label="YoY" change={tile.yoy} changeUnit={tile.changeUnit} />
            </div>
            <div className="mt-auto pt-1 text-xs text-muted" title={period && calendarLabel(period.calendarLabel, lang)}>
              {period?.label ?? tile.period}
            </div>
          </div>
        );
      })}
    </div>
  );
}
