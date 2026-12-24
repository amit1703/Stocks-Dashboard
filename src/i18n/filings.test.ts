import { parseFilings } from '@/src/news/filings';
import { stripIsolates } from './bidi';
import { translateFiling } from './filings';

const he = (title: string) => stripIsolates(translateFiling(title, 'he'));

test('the parts of a filing title are translated, and the company name is not', () => {
  expect(translateFiling('NVIDIA CORP: Quarterly report (10-Q)', 'en')).toBe('NVIDIA CORP: Quarterly report (10-Q)');
  expect(he('NVIDIA CORP: Quarterly report (10-Q)')).toBe('NVIDIA CORP: דוח רבעוני (10-Q)');
  expect(he('Nebius: Quarterly results; Executive or board change (8-K, amended)'))
    .toBe('Nebius: תוצאות רבעוניות; שינוי בהנהלה או בדירקטוריון (8-K, מתוקן)');
  expect(he('A headline of another kind')).toBe('A headline of another kind');
});

test('a company name keeps its last full stop', () => {
  expect(translateFiling('Nebius Group N.V.: Company report (6-K)', 'he')).toBe('\u2066Nebius Group N.V.\u2069: דיווח של החברה (\u20666-K\u2069)');
});

test('every title that a filing can get has a Hebrew version', () => {
  const codes = ['1.03', '4.02', '2.02', '2.01', '5.02', '1.01', '1.02', '1.05', '2.03', '2.05', '2.06', '3.01', '3.02', '4.01', '5.07', '7.01', '8.01', '9.01'];
  const rows = [...['10-Q', '10-K', '20-F', '40-F', '6-K', 'SCHEDULE 13D', '10-K/A'].map((form) => [form, '']), ...codes.map((code) => ['8-K', code])];
  const recent = {
    accessionNumber: rows.map(() => '1'), acceptanceDateTime: rows.map(() => '2026-12-01T00:00:00Z'),
    form: rows.map(([form]) => form), items: rows.map(([, items]) => items), primaryDocument: rows.map(() => 'a.htm'),
  };
  const items = parseFilings({ filings: { recent } }, { ticker: 'X', cik: '1', name: 'X' }, new Date(0));
  expect(items).toHaveLength(rows.length);
  for (const { title } of items) expect(he(title).replace(/^X: |\([^)]*\)$/g, ''), title).not.toMatch(/[A-Za-z]/);
});
