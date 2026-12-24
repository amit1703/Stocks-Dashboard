import type { CardId } from '@/src/contract/ids';

export type View = 'quarterly' | 'annual';
export type Range = 20 | 12 | 4;

const RANGES: Range[] = [20, 12, 4];

/** The view and range as an address carries them. The defaults, quarterly over five years, are left out. */
function query(view?: View, range?: Range): string {
  const params = new URLSearchParams();
  if (view === 'annual') params.set('view', 'annual');
  if (range && range !== 20) params.set('range', String(range));
  return params.size > 0 ? `?${params}` : '';
}

export const stockPath = (ticker: string, view?: View, range?: Range) =>
  `/stock/${encodeURIComponent(ticker.toUpperCase())}${query(view, range)}`;

/** The page of one chart. */
export const chartPath = (ticker: string, card: CardId, view?: View, range?: Range) =>
  `/stock/${encodeURIComponent(ticker.toUpperCase())}/${card}${query(view, range)}`;

/** Where a chart sits on the stock page. */
export const chartAnchor = (card: CardId) => `chart-${card}`;

export function viewFromQuery(params: { view?: string | string[]; range?: string | string[] }): { view?: View; range?: Range } {
  return {
    view: params.view === 'annual' ? 'annual' : params.view === 'quarterly' ? 'quarterly' : undefined,
    range: RANGES.find((r) => String(r) === params.range),
  };
}
