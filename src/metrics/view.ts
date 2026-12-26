import { CARD_DEFS, CARD_IDS, METRIC_LABELS, METRIC_UNITS, TILE_IDS, type CardId, type MetricId } from '@/src/contract/ids';
import type { CardData, Period, Series, Tile, ViewData } from '@/src/contract/types';
import { computeSeries, type ValuationMetric } from './compute';
import type { PeriodTable } from './derive';
import { computeValuation } from './valuation';

const QUARTERS_SHOWN = 20;
const YEARS_SHOWN = 5;
const MAX_NAMED_GAPS = 4;
// A backlog under the revenue of one quarter is service contracts and the like, and says little about demand.
const SMALL_BACKLOG = 'The backlog is small next to revenue, so it is not shown.';

export interface ViewOptions {
  price: number | null;
  currency: string;
  sourceLabel: string;
  /** Why there is no price, when the reason is known. */
  priceNote?: string;
  /** Metrics the source never provides, with the sentence to show instead of "Not reported". */
  notProvided?: Partial<Record<MetricId, string>>;
  /** For the annual view: the quarterly table, because valuation always uses the last four quarters. */
  quarterly?: PeriodTable;
}

type Availability = Pick<CardData, 'status' | 'note'>;

const GROWTH: readonly MetricId[] = ['revenueGrowthYoY', 'revenueGrowthQoQ', 'inventoryGrowthYoY'];
const isEmpty = (series: Series) => series.points.every((p) => p.value === null);

function emptySeries(metric: MetricId, periods: Period[]): Series {
  const unit = METRIC_UNITS[metric];
  return {
    metric, unit, changeUnit: unit === 'percent' ? 'pp' : 'pct',
    points: periods.map((p) => ({ period: p.key, value: null, qoq: null, yoy: null, source: 'computed' })),
  };
}

function describeGaps(gaps: Series[], periods: Period[]): string {
  const isComplete = periods.map((_, i) => gaps.every((s) => s.points[i].value !== null));
  const first = isComplete.indexOf(true);
  const last = isComplete.lastIndexOf(true);
  if (first === -1) return 'Some figures are missing in every period.';

  const missing = periods.filter((_, i) => !isComplete[i]);
  if (missing.length === periods.length - (last - first + 1)) {
    const range = first === last ? `for ${periods[first].label}` : `from ${periods[first].label} to ${periods[last].label}`;
    return `Complete data is available ${range} only.`;
  }
  if (missing.length <= MAX_NAMED_GAPS) {
    const incomplete = gaps.filter((s) => missing.some((p) => s.points[periods.indexOf(p)].value === null));
    // A share of revenue is missing whenever its amount is, so naming the amount is enough.
    const amounts = incomplete.filter((s) => s.unit !== 'percent');
    const names = (amounts.length > 0 ? amounts : incomplete).map((s) => METRIC_LABELS[s.metric]).join(', ');
    return `No figure was published for ${names} in ${missing.map((p) => p.label).join(', ')}.`;
  }
  return `Data runs from ${periods[first].label} to ${periods[last].label}, with ${missing.length} of ${periods.length} periods incomplete.`;
}

function availability(id: CardId, series: Series[], periods: Period[], isAnnual: boolean,
  isReported: (m: MetricId) => boolean, notProvided: NonNullable<ViewOptions['notProvided']> = {}, smallBacklog = false): Availability {
  // Its card also plots revenue growth, which every company has.
  if (id === 'inventory' && !isReported('inventory')) return { status: 'notReported', ...(notProvided.inventory && { note: notProvided.inventory }) };

  if (id === 'backlog' && isReported('backlog') && smallBacklog) return { status: 'notReported', note: SMALL_BACKLOG };

  const expected = series.filter((s) => !(isAnnual && s.metric === 'revenueGrowthQoQ'));
  const empty = expected.filter(isEmpty);
  const tooShort = empty.filter((s) => GROWTH.includes(s.metric) && isReported(s.metric === 'inventoryGrowthYoY' ? 'inventory' : 'revenue'));
  if (empty.length === expected.length) {
    const reason = expected.map((s) => notProvided[s.metric]).find(Boolean);
    if (reason) return { status: 'notReported', note: reason };
    return tooShort.length > 0
      ? { status: 'unavailable', note: 'There is not enough history to show this yet.' }
      : { status: 'notReported' };
  }

  const labels = (list: Series[]) => list.map((s) => METRIC_LABELS[s.metric]).join(', ');
  const notReported = empty.filter((s) => !tooShort.includes(s) && !notProvided[s.metric]);
  const gaps = expected.filter((s) => !empty.includes(s) && s.points.some((p) => p.value === null));
  const notes = [
    ...new Set(empty.map((s) => notProvided[s.metric] ?? false)),
    notReported.length > 0 && `Not reported: ${labels(notReported)}.`,
    tooShort.length > 0 && `Not enough history yet: ${labels(tooShort)}.`,
    gaps.length > 0 && describeGaps(gaps, periods),
  ].filter((note) => note !== false);
  return notes.length > 0 ? { status: 'partial', note: notes.join(' ') } : { status: 'ok' };
}

function valuationAvailability(series: Series[], { currency, price, priceNote }: ViewOptions): Availability {
  if (currency !== 'USD') return { status: 'unavailable', note: 'Valuation is hidden for companies that do not report in US dollars.' };
  if (price === null) return { status: 'unavailable', note: priceNote ?? 'The share price is not available right now.' };
  if (series.every(isEmpty)) return { status: 'unavailable', note: 'Valuation needs four quarters of results.' };
  return { status: 'ok' }; // a single point is all there is
}

/** The part of the page for one table: the latest 20 quarters or 5 years, with every tile and card. */
export function buildView(table: PeriodTable, isAnnual: boolean, opts: ViewOptions): ViewData {
  const shown = isAnnual ? YEARS_SHOWN : QUARTERS_SHOWN;
  const periods = table.periods.slice(-shown);
  const computed = computeSeries(table, isAnnual); // on the full history, so that the oldest shown periods have changes
  const quarterly = isAnnual ? opts.quarterly : table;
  const multiples = quarterly ? computeValuation(quarterly, opts.price) : { pe: null, ps: null, pfcf: null };

  const seriesFor = (metric: MetricId): Series => {
    if (metric in multiples) {
      const series = emptySeries(metric, periods);
      const latest = series.points.at(-1);
      if (latest) latest.value = multiples[metric as ValuationMetric];
      return series;
    }
    const series = computed[metric as Exclude<MetricId, ValuationMetric>];
    return series ? { ...series, points: series.points.slice(-shown) } : emptySeries(metric, periods);
  };

  const latestOf = (metric: MetricId) => seriesFor(metric).points.findLast((p) => p.value !== null)?.value ?? null;
  const [backlog, revenue] = [latestOf('backlog'), latestOf('revenue')];
  const smallBacklog = backlog !== null && revenue !== null && backlog < (isAnnual ? revenue / 4 : revenue);

  const cards = CARD_IDS.map((id): CardData => {
    const series = CARD_DEFS[id].series.map((s) => seriesFor(s.metric));
    const { status, note } = periods.length === 0
      ? { status: 'unavailable' as const, note: `No ${isAnnual ? 'annual' : 'quarterly'} figures are available for this company.` }
      : id === 'valuation'
        ? valuationAvailability(series, opts)
        : availability(id, series, periods, isAnnual, (m) => !isEmpty(seriesFor(m)), opts.notProvided, smallBacklog);
    const hasData = status === 'ok' || status === 'partial';
    return {
      id, status, sourceLabel: opts.sourceLabel, ...(note ? { note } : {}),
      series: hasData ? series : series.map((s) => emptySeries(s.metric, periods)),
    };
  });

  const tiles = TILE_IDS.map((metric): Tile => {
    const { unit, changeUnit, points } = seriesFor(metric);
    const latest = points.at(-1);
    return { id: metric, metric, unit, changeUnit, value: latest?.value ?? null, qoq: latest?.qoq ?? null,
      yoy: latest?.yoy ?? null, period: latest?.period ?? '' };
  });

  return { periods, tiles, cards };
}
