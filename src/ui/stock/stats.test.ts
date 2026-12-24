import { loadSamplePage } from '@/fixtures';
import { keyFigures } from './stats';

const page = loadSamplePage('NVDA')!;
const series = (view: 'quarterly' | 'annual', id: string) => page[view].cards.find((c) => c.id === id)!.series[0];

test('quarterly revenue has its latest figure, the one a year earlier, the extremes and the four-quarter total', () => {
  const { periods } = page.quarterly;
  const revenue = series('quarterly', 'revenue');
  const stats = keyFigures(revenue, periods, 20);
  expect(stats.map((s) => s.id)).toEqual(['latest', 'yearEarlier', 'highest', 'lowest', 'lastFour']);
  const values = revenue.points.map((p) => p.value!);
  expect(stats[0]).toEqual({ id: 'latest', value: values.at(-1), period: periods.at(-1)!.label });
  expect(stats[1]).toMatchObject({ value: values.at(-5), period: periods.at(-5)!.label });
  expect(stats[2].value).toBe(Math.max(...values.slice(-20)));
  expect(stats[4].value).toBeCloseTo(values.slice(-4).reduce((a, b) => a + b, 0));
});

test('a percentage has no total, and a year is compared with the year before', () => {
  expect(keyFigures(series('quarterly', 'margins'), page.quarterly.periods, 20).map((s) => s.id)).not.toContain('lastFour');
  expect(keyFigures(series('annual', 'revenue'), page.annual.periods, 5).map((s) => s.id))
    .toEqual(['latest', 'previousYear', 'highest', 'lowest']);
});

test('the extremes come only from the range shown', () => {
  const revenue = series('quarterly', 'revenue');
  const lowest = keyFigures(revenue, page.quarterly.periods, 4).find((s) => s.id === 'lowest')!;
  expect(lowest.value).toBe(Math.min(...revenue.points.slice(-4).map((p) => p.value!)));
});

test('a series without values has no figures', () => {
  const empty = { ...series('quarterly', 'revenue'), points: series('quarterly', 'revenue').points.map((p) => ({ ...p, value: null })) };
  expect(keyFigures(empty, page.quarterly.periods, 20)).toEqual([]);
});
