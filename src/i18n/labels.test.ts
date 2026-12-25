import { CARD_DEFS, CARD_IDS, METRIC_LABELS, type MetricId } from '@/src/contract/ids';
import { calendarLabel, cardTitle, formatDate, metricLabel, periodLabel } from './labels';

const metrics = Object.keys(METRIC_LABELS) as MetricId[];

test('English labels are those of the contract', () => {
  expect(metrics.map((m) => metricLabel(m, 'en'))).toEqual(Object.values(METRIC_LABELS));
  expect(CARD_IDS.map((id) => cardTitle(id, 'en'))).toEqual(CARD_IDS.map((id) => CARD_DEFS[id].title));
});

test('every metric and card has its own Hebrew label', () => {
  for (const labels of [metrics.map((m) => metricLabel(m, 'he')), CARD_IDS.map((id) => cardTitle(id, 'he'))]) {
    expect(new Set(labels).size).toBe(labels.length);
    for (const label of labels) expect(label).toMatch(/^[^A-Za-z]*[א-ת][^A-Za-z]*$/);
  }
});

test('dates and months are written in Hebrew', () => {
  expect(formatDate('2026-12-23T21:00:00.000Z', 'en')).toBe('Dec 23, 2026');
  expect(formatDate('2026-12-23T21:00:00.000Z', 'he')).toBe('23 בדצמבר 2026');
  expect(calendarLabel('Aug–Oct 2026', 'en')).toBe('Aug–Oct 2026');
  expect(calendarLabel('Aug–Oct 2026', 'he')).toBe('אוגוסט–אוקטובר 2026');
  expect(calendarLabel('Feb 2025–Jan 2026', 'he')).toBe('פברואר 2025–ינואר 2026');
});

test('fiscal periods are written in Hebrew words', () => {
  expect(periodLabel('Q3 FY27', 'en')).toBe('Q3 FY27');
  expect(periodLabel('Q3 FY27', 'he')).toBe('רבעון 3, 2027');
  expect(periodLabel('FY26', 'he')).toBe('2026');
});
