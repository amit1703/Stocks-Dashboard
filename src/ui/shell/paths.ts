import type { CardId } from '@/src/contract/ids';
import type { OverlayId } from '@/src/explain/technicalContent';
import { CATEGORIES } from '@/src/news/categories';
import type { NewsCategory } from '@/src/news/types';
import type { Timeframe } from '@/src/technical/types';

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

/** What the AI cost, and its limit. */
export const AI_COST_PATH = '/ai-cost';

/** The page with all the news, on one of its filters. */
export const newsPath = (about: NewsCategory = 'all') => (about === 'all' ? '/news' : `/news?about=${about}`);

export const categoryFromQuery = (params: { about?: string | string[] }): NewsCategory =>
  CATEGORIES.find(({ id }) => id === params.about)?.id ?? 'all';

/** The technical page of a stock. The default, daily candles, is left out of the address. */
export const technicalPath = (ticker: string, timeframe: Timeframe = '1d') =>
  `/technical/${encodeURIComponent(ticker.toUpperCase())}${timeframe === '1d' ? '' : `?tf=${timeframe}`}`;

/** The daily chart with only what stands out in it now, which is what a stock in a list of setups opens. */
export const setupPath = (ticker: string) => `${technicalPath(ticker)}?view=setup`;

export function timeframeFromQuery(params: { tf?: string | string[] }): Timeframe {
  return params.tf === '4h' || params.tf === '1h' ? params.tf : '1d';
}

/** The page that explains a drawing. With a ticker, it leads back to the chart it was opened from. */
export function overlayPath(id: OverlayId, ticker?: string, timeframe: Timeframe = '1d'): string {
  const params = new URLSearchParams();
  if (ticker) params.set('ticker', ticker.toUpperCase());
  if (ticker && timeframe !== '1d') params.set('tf', timeframe);
  return `/technical/learn/${id}${params.size > 0 ? `?${params}` : ''}`;
}
