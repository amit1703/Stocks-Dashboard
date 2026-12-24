'use client';

import type { JSX } from 'react';
import { formatValue } from '@/src/contract/format';
import { METRIC_LABELS } from '@/src/contract/ids';
import type { Period, Tile } from '@/src/contract/types';
import { ChangeBadge } from './ChangeBadge';

export function Tiles({ tiles, periods, currency }: { tiles: Tile[]; periods: Period[]; currency: string }): JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden border-y border-panel-border bg-panel-border sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((tile) => {
        const period = periods.find((p) => p.key === tile.period);
        const isAnnual = period?.fiscalQuarter === null;
        return (
          <div
            key={tile.id}
            data-testid={`tile-${tile.id}`}
            className="flex min-w-0 flex-col gap-1 bg-bg px-4 py-4 lg:first:ps-0"
          >
            <div className="text-sm text-muted">{METRIC_LABELS[tile.metric]}</div>
            <div className="text-3xl font-semibold [font-variant-numeric:proportional-nums]">
              {formatValue(tile.value, tile.unit, currency)}
            </div>
            <div className="flex flex-col gap-0.5">
              {!isAnnual && <ChangeBadge label="QoQ" change={tile.qoq} changeUnit={tile.changeUnit} />}
              <ChangeBadge label="YoY" change={tile.yoy} changeUnit={tile.changeUnit} />
            </div>
            <div className="mt-auto pt-1 text-xs text-muted" title={period?.calendarLabel}>
              {period?.label ?? tile.period}
            </div>
          </div>
        );
      })}
    </div>
  );
}
