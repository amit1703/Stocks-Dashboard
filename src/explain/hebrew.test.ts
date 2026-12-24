import { loadSamplePage, SAMPLE_TICKERS } from '@/fixtures';
import type { CardId, MetricId } from '@/src/contract/ids';
import type { CompanyPageData, Series } from '@/src/contract/types';
import { stripIsolates } from '@/src/i18n/bidi';
import { getExplanation } from './index';
import { describePace, describeSeries } from './sentences';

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
  return describeSeries(series, all, view, 'USD', 'he');
}
const eight = (grew: number): Point[] => Array.from({ length: 8 }, (_, i) => ({ value: 1e9, yoy: i < 8 - grew ? -0.1 : 0.1 }));

describe('Hebrew sentences', () => {
  test('agree with a plural feminine subject', () => {
    expect(say('revenue', 'currency', [{ value: 115.844e9, yoy: 1.032, qoq: 0.204 }])).toBe(
      'ההכנסות עמדו על $115.8B ברבעון Q3 FY27, עלייה של 103.2% לעומת הרבעון המקביל אשתקד ועלייה של 20.4% לעומת הרבעון הקודם.');
  });

  test('agree with a plural masculine subject, in percentage points', () => {
    expect(say('grossMargin', 'percent', [{ value: 0.734, yoy: -0.012, qoq: 0.0004 }])).toBe(
      'שולי הרווח הגולמי עמדו על 73.4% ברבעון Q3 FY27, ירידה של 1.2 נקודות אחוז לעומת הרבעון המקביל אשתקד וכמעט ללא שינוי לעומת הרבעון הקודם.');
  });

  test('say that a loss is negative and what it was before', () => {
    expect(say('netIncome', 'currency', [{ value: -3e9 }, {}, {}, { value: -2e9 }, { value: -1e9 }])).toBe(
      'הרווח הנקי היה שלילי ועמד על -$1.0B ברבעון Q3 FY27. ברבעון המקביל אשתקד הוא עמד על -$3.0B. ברבעון הקודם הוא עמד על -$2.0B.');
  });

  test('compare years in the annual view', () => {
    expect(say('inventory', 'currency', [{ value: 1e9 }, { value: 2e9, yoy: 1 }], 'annual'))
      .toBe('המלאי עמד על $2.0B בשנת FY26, עלייה של 100.0% לעומת השנה הקודמת.');
    expect(say('netIncome', 'currency', [{ value: -2e9 }, { value: 1e9 }], 'annual'))
      .toBe('הרווח הנקי עמד על $1.0B בשנת FY26. בשנה הקודמת הוא עמד על -$2.0B.');
  });

  test.each([
    [8, 'בכל שמונת הרבעונים האחרונים נרשמה עלייה לעומת הרבעון המקביל בשנה שלפניו.'],
    [5, 'ב-5 מתוך שמונת הרבעונים האחרונים נרשמה עלייה לעומת הרבעון המקביל בשנה שלפניו.'],
    [1, 'רק באחד מתוך שמונת הרבעונים האחרונים נרשמה עלייה לעומת הרבעון המקביל בשנה שלפניו.'],
    [0, 'באף אחד משמונת הרבעונים האחרונים לא נרשמה עלייה לעומת הרבעון המקביל בשנה שלפניו.'],
  ])('a streak of %i', (grew, sentence) => {
    expect(say('capex', 'currency', eight(grew))!.endsWith(` ${sentence}`)).toBe(true);
  });

  test('tie a multiple to the current price', () => {
    expect(say('pe', 'ratio', [{ value: 41.26 }])).toBe(
      'מכפיל הרווח (P/E) עומד על 41.3x לפי מחיר המניה הנוכחי, על בסיס ארבעת הרבעונים שהסתיימו ב-Q3 FY27.');
    expect(say('pe', 'ratio', [{ value: 41.26 }], 'annual')).toBe('מכפיל הרווח (P/E) עומד על 41.3x לפי מחיר המניה הנוכחי.');
  });

  test('leave out changes that a possible split distorts', () => {
    expect(say('sharesDiluted', 'shares', [{ value: 1e9, yoy: 9, flags: ['possibleSplit'] }])).toBe(
      'מספר המניות המדולל עמד על 1.00B ברבעון Q3 FY27. הייתה לאחרונה קפיצה של יותר מ-40%, וייתכן שמקורה בפיצול מניות שהנתונים כאן לא הותאמו אליו. לכן השינויים לא מוצגים.');
  });

  test.each([
    [0.3, 0.2, 'קצב הצמיחה עולה.'], [0.2, 0.3, 'קצב הצמיחה יורד.'], [0.2, 0.205, 'קצב הצמיחה יציב.'],
    [-0.1, -0.2, 'הירידה מתמתנת.'], [-0.2, -0.1, 'הירידה מחריפה.'], [-0.2, -0.205, 'קצב הירידה יציב.'],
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
      expect([he.thisPeriod === null, he.typeNote === null]).toEqual([en.thisPeriod === null, en.typeNote === null]);
      const texts = [he.what, he.periodHeading!, he.thisPeriod, he.typeNote, ...he.learnMore.flatMap((l) => [l.heading, l.body])].filter((t) => t !== null);
      for (const text of texts) {
        expect(text).toMatch(/[א-ת]/);
        expect(text).not.toMatch(/NaN|undefined/);
      }
      // The same figures appear in both languages.
      const figures = (text: string | null) => (text ?? '').match(/-?\$?\d[\d.]*[%BMTx]?/g)?.filter((n) => /[.]/.test(n)) ?? [];
      expect(figures(stripIsolates(he.thisPeriod ?? ''))).toEqual(figures(en.thisPeriod));
    }
  }
});

test('Hebrew text keeps each figure in one left-to-right piece', () => {
  const page = loadSamplePage('NBIS')!;
  const id: CardId = 'freeCashFlow';
  const { thisPeriod } = getExplanation(page.quarterly.cards.find((c) => c.id === id)!, page.quarterly.periods, page.company, 'quarterly', 'he');
  expect(thisPeriod).toMatch(/\u2066-\$[\d.]+[BM]\u2069/);
});
