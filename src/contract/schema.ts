import { z } from 'zod';
import { BASE_METRICS, CARD_IDS, DERIVED_METRICS, METRIC_UNITS, TILE_IDS } from './ids';
import type { CompanyPageData } from './types';

const metricId = z.enum([...BASE_METRICS, ...DERIVED_METRICS]);
const unit = z.enum(['currency', 'percent', 'perShare', 'shares', 'ratio']);
const changeUnit = z.enum(['pct', 'pp']);
const sourceId = z.enum(['sec', 'alphavantage', 'yahoo', 'twelvedata', 'manual', 'computed', 'sample']);
const nullableNumber = z.number().nullable();

const period = z.object({
  key: z.string().regex(/^FY\d{4}(-Q[1-4])?$/),
  fiscalYear: z.number().int(),
  fiscalQuarter: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).nullable(),
  label: z.string(),
  start: z.iso.date(),
  end: z.iso.date(),
  calendarLabel: z.string(),
});

const dataPoint = z.object({
  period: z.string(),
  value: nullableNumber,
  qoq: nullableNumber,
  yoy: nullableNumber,
  source: sourceId,
  flags: z.array(z.enum(['derived', 'splitAdjusted', 'possibleSplit'])).optional(),
});

const series = z.object({ metric: metricId, unit, changeUnit, points: z.array(dataPoint) });

const card = z.object({
  id: z.enum(CARD_IDS),
  status: z.enum(['ok', 'partial', 'notReported', 'unavailable']),
  series: z.array(series),
  note: z.string().optional(),
  sourceLabel: z.string(),
});

const tile = z.object({
  id: z.enum(TILE_IDS),
  metric: metricId,
  unit,
  changeUnit,
  value: nullableNumber,
  qoq: nullableNumber,
  yoy: nullableNumber,
  period: z.string(),
});

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((item, i) => item === b[i]);

/** The rules the contract fixes beyond the shape of the data. */
function viewSchema(isAnnual: boolean) {
  return z
    .object({ periods: z.array(period), tiles: z.array(tile), cards: z.array(card) })
    .superRefine((view, ctx) => {
      const fail = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });

      const checkUnits = (item: z.infer<typeof series> | z.infer<typeof tile>, path: (string | number)[]) => {
        if (item.unit !== METRIC_UNITS[item.metric]) fail(path, `unit of ${item.metric} must be ${METRIC_UNITS[item.metric]}`);
        if (item.changeUnit !== (item.unit === 'percent' ? 'pp' : 'pct')) fail(path, `wrong changeUnit for unit ${item.unit}`);
      };

      if (!sameList(view.cards.map((c) => c.id), CARD_IDS)) fail(['cards'], 'cards must be all of CARD_IDS, in order');
      if (!sameList(view.tiles.map((t) => t.id), TILE_IDS)) fail(['tiles'], 'tiles must be all of TILE_IDS, in order');

      view.periods.forEach((p, i) => {
        if ((p.fiscalQuarter === null) !== isAnnual) fail(['periods', i], `period does not belong in the ${isAnnual ? 'annual' : 'quarterly'} view`);
      });

      view.tiles.forEach((t, i) => {
        checkUnits(t, ['tiles', i]);
        if (isAnnual && t.qoq !== null) fail(['tiles', i], 'qoq must be null in the annual view');
      });

      const periodKeys = view.periods.map((p) => p.key);
      view.cards.forEach((c, ci) => {
        const isEmpty = c.status === 'notReported' || c.status === 'unavailable';
        c.series.forEach((s, si) => {
          const path = ['cards', ci, 'series', si];
          checkUnits(s, path);
          if (!sameList(s.points.map((p) => p.period), periodKeys)) fail(path, 'series must have one point per period, in order');
          if (isEmpty && s.points.some((p) => p.value !== null)) fail(path, `a ${c.status} card must have only null values`);
          if (isAnnual && s.points.some((p) => p.qoq !== null)) fail(path, 'qoq must be null in the annual view');
        });
      });
    });
}

export const companyPageDataSchema: z.ZodType<CompanyPageData> = z.object({
  company: z.object({
    ticker: z.string().min(1),
    name: z.string().min(1),
    cik: z.string(),
    currency: z.string().min(1),
    companyType: z.enum(['hyperscaler', 'semiconductor', 'software', 'other']),
    fiscalYearEndMonth: z.number().int().min(1).max(12),
    isForeignFiler: z.boolean(),
    isFinancial: z.boolean().optional(),
  }),
  price: z.object({
    value: z.number(), currency: z.string(), asOf: z.string(), change: nullableNumber,
    high52w: z.number(), low52w: z.number(), source: sourceId,
  }).nullable(),
  nextReport: z.object({ date: z.iso.date(), estimated: z.boolean() }).nullable(),
  quarterly: viewSchema(false),
  annual: viewSchema(true),
  notices: z.array(z.object({ level: z.enum(['info', 'warn']), text: z.string() })),
  fetchedAt: z.iso.datetime(),
});
