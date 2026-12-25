import { loadSamplePage, SAMPLE_TICKERS } from '@/fixtures';
import type { MetricId } from '@/src/contract/ids';
import type { CompanyPageData, Series } from '@/src/contract/types';
import { getExplanation } from './index';
import { describeMove, describePace, describeStreak } from './sentences';

type Point = Partial<Series['points'][number]>;
const periods = Array.from({ length: 9 }, (_, i) => {
  const n = 2027 * 4 + 2 - (8 - i);
  const [fiscalYear, fiscalQuarter] = [Math.floor(n / 4), ((n % 4) + 1) as 1 | 2 | 3 | 4];
  return { key: `${n}`, fiscalYear, fiscalQuarter, label: `Q${fiscalQuarter} FY${fiscalYear % 100}`, start: '', end: '', calendarLabel: '' };
});
const years = [2025, 2026].map((y) => ({ key: `${y}`, fiscalYear: y, fiscalQuarter: null, label: `FY${y % 100}`, start: '', end: '', calendarLabel: '' }));

function say(metric: MetricId, unit: Series['unit'], points: Point[], view: 'quarterly' | 'annual' = 'quarterly') {
  const all = view === 'annual' ? years : periods;
  const offset = all.length - points.length;
  const series: Series = { metric, unit, changeUnit: unit === 'percent' ? 'pp' : 'pct',
    points: all.map((p, i) => ({ period: p.key, value: null, yoy: null, qoq: null, source: 'sec', ...points[i - offset] })) };
  return describeMove(series, all, view, 'he');
}
const streak = (points: Point[]) => describeStreak({ metric: 'capex', unit: 'currency', changeUnit: 'pct',
  points: periods.map((p, i) => ({ period: p.key, value: null, yoy: null, qoq: null, source: 'sec', ...points[i - 1] })) }, periods, 'quarterly', 'he');
const eight = (grew: number): Point[] => Array.from({ length: 8 }, (_, i) => ({ value: 1e9, yoy: i < 8 - grew ? -0.1 : 0.1 }));

describe('Hebrew sentences', () => {
  test('agree with the gender and number of the subject', () => {
    expect(say('revenue', 'currency', [{ value: 1e9, yoy: 1.032, qoq: 0.204 }])).toBe('ההכנסות עלו לעומת אותו רבעון אשתקד וגם לעומת הרבעון הקודם.');
    expect(say('grossMargin', 'percent', [{ value: 0.734, yoy: 0.012, qoq: -0.02 }])).toBe('שולי הרווח הגולמי עלו לעומת אותו רבעון אשתקד, אבל ירדו לעומת הרבעון הקודם.');
    expect(say('capex', 'currency', [{ value: 1e9, yoy: -0.2, qoq: 0.0004 }])).toBe('ההשקעות ההוניות ירדו לעומת אותו רבעון אשתקד, וכמעט לא השתנו לעומת הרבעון הקודם.');
    expect(say('inventory', 'currency', [{ value: 2e9, yoy: 1 }], 'annual')).toBe('המלאי עלה לעומת השנה הקודמת.');
  });

  test('say that the company loses money, and whether more than before', () => {
    expect(say('netIncome', 'currency', [{ value: -1e9 }, {}, {}, {}, { value: -3e9 }])).toBe('החברה מפסידה כסף, וההפסד גדול יותר מאשר באותו רבעון אשתקד.');
    expect(say('freeCashFlow', 'currency', [{ value: -1e9 }])).toBe('החברה מוציאה יותר מזומן ממה שהיא מייצרת.');
    expect(say('netIncome', 'currency', [{ value: -2e9 }, { value: 1e9 }], 'annual')).toBe('החברה מרוויחה, אחרי הפסד בשנה הקודמת.');
  });

  test.each([
    [8, 'בכל שמונת הרבעונים האחרונים נרשמה עלייה לעומת הרבעון המקביל בשנה שלפניו.'],
    [5, 'ב-5 מתוך שמונת הרבעונים האחרונים נרשמה עלייה לעומת הרבעון המקביל בשנה שלפניו.'],
    [1, 'רק באחד מתוך שמונת הרבעונים האחרונים נרשמה עלייה לעומת הרבעון המקביל בשנה שלפניו.'],
    [0, 'באף אחד משמונת הרבעונים האחרונים לא נרשמה עלייה לעומת הרבעון המקביל בשנה שלפניו.'],
  ])('a streak of %i', (grew, sentence) => {
    expect(streak(eight(grew))).toBe(sentence);
  });

  test.each([
    [0.3, 0.2, 'קצב הצמיחה עולה.'], [0.2, 0.3, 'קצב הצמיחה יורד.'], [0.2, 0.205, 'קצב הצמיחה כמעט לא השתנה.'],
    [-0.1, -0.2, 'הירידה מתמתנת.'], [-0.2, -0.1, 'הירידה מחריפה.'], [-0.2, -0.205, 'קצב הירידה כמעט לא השתנה.'],
    [0.1, -0.1, 'ההכנסות חזרו לגדול.'], [-0.1, 0.1, 'ההכנסות התחילו לרדת.'], [0.1, null, null],
  ])('pace %s after %s', (latest, previous, text) => {
    expect(describePace(latest, previous, 'he')).toBe(text);
  });
});

test.each(SAMPLE_TICKERS)('%s: every card is explained in Hebrew wherever English is', (ticker) => {
  const page: CompanyPageData = loadSamplePage(ticker)!;
  for (const view of ['quarterly', 'annual'] as const) {
    for (const card of page[view].cards) {
      const [en, he] = (['en', 'he'] as const).map((lang) => getExplanation(card, page[view].periods, page.company, view, lang));
      expect([he.summary === null, he.detail === null, he.typeNote === null]).toEqual([en.summary === null, en.detail === null, en.typeNote === null]);
      const texts = [he.what, he.summary, he.detail, he.typeNote, ...he.learnMore.flatMap((l) => [l.heading, l.body])].filter((t) => t !== null);
      for (const text of texts) {
        expect(text).toMatch(/[א-ת]/);
        expect(text).not.toMatch(/NaN|undefined/);
      }
    }
  }
});
