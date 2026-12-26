import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { BASE_METRICS, METRIC_UNITS, type BaseMetricId } from '@/src/contract/ids';
import type { RawFact, StatementSource } from '@/src/sources/types';

const POINT_IN_TIME: ReadonlySet<BaseMetricId> = new Set(['cash', 'shortTermInvestments', 'totalDebt', 'inventory', 'backlog']);

const metricSchema = z.enum(BASE_METRICS);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const quarterSchema = z.object({
  end: z.string().regex(/^\d{4}-(03-31|06-30|09-30|12-31)$/, 'must be the last day of a calendar quarter'),
  filed: isoDate,
  url: z.string(),
  values: z.partialRecord(metricSchema, z.number()),
  // Metrics taken from a filing other than `url`.
  otherSources: z.array(z.object({ filed: isoDate, url: z.string(), metrics: z.array(metricSchema) })).default([]),
  note: z.string().optional(),
});
const fileSchema = z.object({
  ticker: z.string(), currency: z.string(), source: z.string(), quarters: z.array(quarterSchema),
});

function quarterFacts(quarter: z.infer<typeof quarterSchema>, currency: string): RawFact[] {
  const [year, month] = quarter.end.split('-').map(Number);
  const start = `${year}-${String(month - 2).padStart(2, '0')}-01`;
  return (Object.entries(quarter.values) as [BaseMetricId, number][]).map(([metric, value]) => ({
    metric,
    start: POINT_IN_TIME.has(metric) ? null : start,
    end: quarter.end,
    value,
    currency: METRIC_UNITS[metric] === 'shares' ? null : currency,
    form: '6-K',
    filed: quarter.otherSources.find((s) => s.metrics.includes(metric))?.filed ?? quarter.filed,
    source: 'manual',
  }));
}

// Quarterly figures typed in by hand from a company's results releases, one file per ticker.
export function createManualSource(dir = 'data/manual-quarters'): StatementSource {
  return {
    id: 'manual',
    async fetchFacts({ ticker }) {
      if (!/^[A-Za-z0-9.-]+$/.test(ticker)) return [];
      let text: string;
      try {
        text = await readFile(join(dir, `${ticker.toUpperCase()}.json`), 'utf8');
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
        throw error;
      }
      const file = fileSchema.parse(JSON.parse(text));
      return file.quarters.flatMap((quarter) => quarterFacts(quarter, file.currency));
    },
  };
}
