'use client';

import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { formatValue } from '@/src/contract/format';
import type { CardId, TileId } from '@/src/contract/ids';
import type { CompanyPageData, Period, StockPrice, Tile } from '@/src/contract/types';
import { calendarLabel, formatDay, metricLabel, periodLabel } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { translateNote } from '@/src/i18n/notes';
import { chartAnchor, type View } from '@/src/ui/shell/paths';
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
export function Tiles({ tiles: all, periods, currency, isFinancial = false }: {
  tiles: Tile[]; periods: Period[]; currency: string; isFinancial?: boolean;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  // A financial company has no gross margin or free cash flow, and a dash would look like a figure that is late.
  const tiles = isFinancial ? all.filter((tile) => tile.value !== null) : all;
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

/** The place of the price between the lowest and the highest of the last 52 weeks. Low is on the left in every language. */
function YearRange({ price }: { price: StockPrice }): JSX.Element {
  const { value, low52w, high52w, currency } = price;
  const place = high52w > low52w ? Math.min(1, Math.max(0, (value - low52w) / (high52w - low52w))) : 0.5;
  return (
    <span dir="ltr" className="mt-auto block max-w-44">
      <span aria-hidden="true" className="relative mt-3 block h-1 rounded-full bg-panel-border">
        <span className="absolute top-1/2 size-2.5 -translate-1/2 rounded-full bg-text" style={{ left: `${place * 100}%` }} />
      </span>
      <span className="mt-2 flex flex-wrap justify-between gap-x-1 text-xs sm:text-sm">
        <span>{formatValue(low52w, 'perShare', currency)}</span>
        <span>{formatValue(high52w, 'perShare', currency)}</span>
      </span>
    </span>
  );
}

/** What the market says today: the value of the company, the range of its price, its next report and the multiples. */
export function MarketTiles({ page, view, href }: { page: CompanyPageData; view: View; href: string }): JSX.Element | null {
  const lang = useLang();
  const t = useMessages();
  const { price, nextReport } = page;
  const valuation = page[view].cards.find((card) => card.id === 'valuation')!;
  const hasMultiples = valuation.status !== 'unavailable';
  // Shares and price do not fit together where the multiples are hidden, for example when a US share stands for several ordinary ones.
  const shares = hasMultiples ? page.quarterly.cards.find((card) => card.id === 'shares')?.series[0]?.points.findLast((p) => p.value !== null)?.value : null;

  return (
    <div id={chartAnchor('valuation')} className="scroll-mt-44 lg:scroll-mt-40">
      {(price || nextReport || hasMultiples) && (
        <TileRow title={t.market.title}>
          {price && shares && (
            <div data-testid="tile-marketCap" className={TILE}>
              <span className={LABEL}>{t.market.cap}</span>
              <span className={`mt-auto ${VALUE}`}><Ltr>{formatValue(price.value * shares, 'currency', price.currency)}</Ltr></span>
            </div>
          )}
          {price && (
            <div data-testid="tile-range52w" className={TILE}>
              <span className={LABEL}>{t.market.range52w}</span>
              <YearRange price={price} />
            </div>
          )}
          {nextReport && (
            <div data-testid="tile-nextReport" className={TILE}>
              <span className={LABEL}>{t.market.nextReport}</span>
              <span className={`mt-auto ${VALUE}`}>{formatDay(nextReport.date, lang)}</span>
              {nextReport.estimated && <span className="text-xs text-muted">{t.market.estimated}</span>}
            </div>
          )}
          {hasMultiples && valuation.series.map((s) => (
            <Link key={s.metric} href={href} data-testid={`tile-${s.metric}`} className={`group ${TILE}`}>
              <span className={`${LABEL} group-hover:underline`}>{metricLabel(s.metric, lang)}</span>
              <span className={`mt-auto ${VALUE}`}><Ltr>{formatValue(s.points.at(-1)?.value ?? null, 'ratio')}</Ltr></span>
            </Link>
          ))}
        </TileRow>
      )}
      {!hasMultiples && <p className="mt-3 text-sm text-muted">{valuation.note ? translateNote(valuation.note, lang) : t.notAvailable}</p>}
    </div>
  );
}
