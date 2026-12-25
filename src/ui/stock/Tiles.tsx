'use client';

import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { formatValue } from '@/src/contract/format';
import type { CardId, TileId } from '@/src/contract/ids';
import type { CardData, Period, Tile } from '@/src/contract/types';
import { calendarLabel, metricLabel, periodLabel } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { translateNote } from '@/src/i18n/notes';
import { chartAnchor } from '@/src/ui/shell/paths';
import { ChangeBadge } from './ChangeBadge';

const CHART_OF: Record<TileId, CardId> = {
  revenue: 'revenue', revenueGrowthYoY: 'revenueGrowth', grossMargin: 'margins', operatingMargin: 'margins',
  freeCashFlow: 'freeCashFlow', epsDiluted: 'earnings',
};

function TileRow({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <section aria-label={title}>
      <h2 className="mb-3 text-xs text-muted">{title}</h2>
      <div className="grid grid-cols-3 gap-x-4 gap-y-5 lg:flex lg:gap-x-0">{children}</div>
    </section>
  );
}

const TILE = 'flex min-w-0 flex-col gap-0.5 lg:flex-1 lg:border-s lg:border-panel-border lg:ps-6 lg:first:border-s-0 lg:first:ps-0 xl:ps-8';
const LABEL = 'text-xs text-muted sm:text-sm';
const VALUE = 'text-xl font-semibold leading-tight sm:text-[1.75rem] [font-variant-numeric:proportional-nums]';

/** The figures of the latest period. This is the one place on the page that states them; each leads to its chart. */
export function Tiles({ tiles, periods, currency }: { tiles: Tile[]; periods: Period[]; currency: string }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const latest = periods.find((p) => p.key === tiles[0]?.period);
  const isAnnual = latest?.fiscalQuarter === null;
  return (
    <TileRow title={latest ? t.resultsOf(`${periodLabel(latest.label, lang)} (${calendarLabel(latest.calendarLabel, lang)})`) : t.keyFigures}>
      {tiles.map((tile) => (
        <a key={tile.id} href={`#${chartAnchor(CHART_OF[tile.id])}`} data-testid={`tile-${tile.id}`} className={`group ${TILE}`}>
          <span className={`${LABEL} group-hover:underline`}>{metricLabel(tile.metric, lang)}</span>
          <span className={`mt-auto ${VALUE}`}><Ltr>{formatValue(tile.value, tile.unit, currency)}</Ltr></span>
          {!isAnnual && <ChangeBadge label="QoQ" change={tile.qoq} changeUnit={tile.changeUnit} />}
          <ChangeBadge label="YoY" change={tile.yoy} changeUnit={tile.changeUnit} />
        </a>
      ))}
    </TileRow>
  );
}

/** The multiples exist only at the current price, so they are figures and not a chart. */
export function ValuationTiles({ card, href }: { card: CardData; href: string }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  if (card.status === 'unavailable') {
    return (
      <p id={chartAnchor('valuation')} className="text-sm text-muted">
        {card.note ? translateNote(card.note, lang) : t.notAvailable}
      </p>
    );
  }
  return (
    <div id={chartAnchor('valuation')} className="scroll-mt-44 lg:scroll-mt-40">
      <TileRow title={t.valuationNow}>
        {card.series.map((s) => (
          <Link key={s.metric} href={href} data-testid={`tile-${s.metric}`} className={`group ${TILE}`}>
            <span className={`${LABEL} group-hover:underline`}>{metricLabel(s.metric, lang)}</span>
            <span className={`mt-auto ${VALUE}`}><Ltr>{formatValue(s.points.at(-1)?.value ?? null, 'ratio')}</Ltr></span>
          </Link>
        ))}
      </TileRow>
    </div>
  );
}
