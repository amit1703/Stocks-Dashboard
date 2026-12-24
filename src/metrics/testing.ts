import AMD from '@/fixtures/sec/AMD.json';
import MSFT from '@/fixtures/sec/MSFT.json';
import NBIS from '@/fixtures/sec/NBIS.json';
import NVDA from '@/fixtures/sec/NVDA.json';
import SNOW from '@/fixtures/sec/SNOW.json';
import TSM from '@/fixtures/sec/TSM.json';
import type { BaseMetricId } from '@/src/contract/ids';
import type { RawFact } from '@/src/sources/types';
import { parseCompanyFacts } from '@/src/sources/sec/parse';
import type { PeriodTable } from './derive';
import { makePeriod } from './periods';

// Helpers for the tests of this folder.

const FILES = { AMD, MSFT, NBIS, NVDA, SNOW, TSM };
export const recordedFacts = (ticker: keyof typeof FILES): RawFact[] => parseCompanyFacts(FILES[ticker]);

export const NVDA_SPLITS = [{ date: '2021-07-20', ratio: 4 }, { date: '2024-06-10', ratio: 10 }];

/** A fact in dollars, filed a month after its period unless told otherwise. */
export function fact(metric: BaseMetricId, start: string | null, end: string, value: number, more: Partial<RawFact> = {}): RawFact {
  const filed = new Date(Date.parse(end) + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return { metric, start, end, value, currency: metric === 'sharesDiluted' ? null : 'USD', form: '10-Q', filed, source: 'sec', ...more };
}

/** Consecutive calendar quarters (or years) from 2024 on, with the given values, oldest first. */
export function table(values: Partial<Record<BaseMetricId, (number | null)[]>>, isAnnual = false): PeriodTable {
  const count = Object.values(values)[0].length;
  const iso = (year: number, month: number, day: number) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
  const months = isAnnual ? 12 : 3;
  return {
    periods: Array.from({ length: count }, (_, i) => makePeriod(iso(2024, i * months, 1), iso(2024, (i + 1) * months, 0), 12,
      isAnnual ? null : ((i % 4) + 1) as 1 | 2 | 3 | 4)),
    values: Object.fromEntries(Object.entries(values).map(([metric, list]) => [
      metric, list.map((value) => (value === null ? null : { value, source: 'sec' as const, flags: [] }))])),
  };
}
