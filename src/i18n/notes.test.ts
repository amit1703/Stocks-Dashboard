import { loadSamplePage, SAMPLE_TICKERS } from '@/fixtures';
import overrides from '@/data/overrides.json';
import { LIMIT_REACHED } from '@/src/ai/spending';
import { stripIsolates } from './bidi';
import { translateNote } from './notes';

const he = (text: string) => stripIsolates(translateNote(text, 'he'));

test('English notes stay as they are', () => {
  expect(translateNote('Missing: Q1 FY25.', 'en')).toBe('Missing: Q1 FY25.');
});

test.each([
  ['Complete data is available from Q3 FY25 to Q3 FY26 only.', 'נתונים מלאים קיימים רק מרבעון 3 של 2025 עד רבעון 3 של 2026.'],
  ['Complete data is available for FY25 only.', 'נתונים מלאים קיימים רק עבור 2025.'],
  ['No figure was published for Diluted EPS in Q4 FY24, Q4 FY25.', 'לא פורסם נתון של רווח מדולל למניה עבור רבעון 4 של 2024, רבעון 4 של 2025.'],
  ['Not reported: Total debt. Missing: Q4 FY24, Q4 FY25.', 'לא דווח: סך החוב. חסר: רבעון 4 של 2024, רבעון 4 של 2025.'],
  ['The latest figures available for this company are for the period that ended on Dec 31, 2024. It may have published newer reports.',
    'הנתונים האחרונים שיש לחברה הזאת הם לתקופה שהסתיימה ב-31 בדצמבר 2024. ייתכן שהיא פרסמה מאז דוחות חדשים יותר.'],
])('%s', (text, expected) => {
  expect(he(text)).toBe(expected);
});

// Every sentence the server can put on a page. Add a new one here and to notes.ts.
const SERVER_TEXTS = [
  ...SAMPLE_TICKERS.flatMap((ticker) => {
    const page = loadSamplePage(ticker)!;
    return [...page.notices.map((n) => n.text), ...[...page.quarterly.cards, ...page.annual.cards].flatMap((c) => [c.note ?? '', c.sourceLabel])];
  }),
  ...Object.values(overrides).flatMap((o) => ('historyNote' in o ? [o.historyNote, ...o.notes] : [])),
  'These are sample prices, not real ones.',
  'This is a financial company, so only the figures that fit one are shown. Gross and operating margin, free cash flow, and cash against debt are left out, because interest and customer money are part of its business.',
  'Not shown for a financial company.',
  'Gross and operating margin do not fit a financial company.',
  'Some share figures may not be adjusted for a stock split.',
  'Some figures are missing in every period.',
  'Data runs from Q4 FY24 to Q3 FY27, with 10 of 20 periods incomplete.',
  'There is not enough history to show this yet.',
  'Add GEMINI_API_KEY to .env.local to see AI summaries and Hebrew headlines.',
  LIMIT_REACHED,
  'Gemini did not accept the key. Check GEMINI_API_KEY in .env.local.',
  'The credit of the Gemini key is used up. Add credit, or put a free key in GEMINI_API_KEY in .env.local.',
  'Gemini does not offer this model. Check GEMINI_MODEL in .env.local.',
  'The Gemini limit is used up for now. Try again later.',
  'Gemini could not be reached.',
  'Gemini gave no usable answer.',
  'Add GEMINI_API_KEY to .env.local to see what is said in the videos.',
  'The daily number of videos was reached. The others will be summarized tomorrow.',
  'Some channels could not be checked.',
  'Not enough history yet: Revenue growth YoY, Inventory growth YoY.',
  'Valuation needs four quarters of results.',
  'Valuation is shown only for common shares.',
  'Valuation is hidden for companies that do not report in US dollars.',
  'The share price is not available right now.',
  'No quarterly figures are available for this company.',
  'No annual figures are available for this company.',
  'The SEC has no financial statements for this symbol. It may be a fund, or a company that listed recently.',
  'Quarterly data is hidden because it is in another currency than the annual reports.',
  'Quarterly data is not available for this company because it reports to the SEC only once a year. Add ALPHAVANTAGE_API_KEY to .env.local to see quarters.',
  'Alpha Vantage could not provide quarters right now: its daily limit may be used up. Try again tomorrow.',
  'Alpha Vantage has no quarters for it either.',
  'Alpha Vantage does not provide EPS.',
  'The backlog is small next to revenue, so it is not shown.',
  "The company's own report on these results could not be read.",
  'Prices could not be updated. Showing those of Dec 23, 2026.',
  'Yahoo Finance did not answer, so these prices are from Twelve Data.',
  'The 200-day average needs 200 days of trading; this stock has 30.',
  'The 200-week average needs 200 weeks of trading; this stock has 109.',
  'Could not be reached.',
  'Some of it could not be loaded.',
  'Add SEC_CONTACT to .env.local to see filings.',
  'Some companies in the watchlist are not in the SEC list.',
  'Quarterly EPS is empty because Alpha Vantage, the source of these quarters, does not include it in its statements. The annual view has EPS from the SEC. Quarterly share counts are shares outstanding, not diluted shares.',
  'Quarterly figures were last updated on Dec 1, 2026.',
  'The share price could not be updated. It is from Dec 23, 2026.',
  'The SEC could not be reached. These figures were last updated on Dec 23, 2026.',
];

test.each([...new Set(SERVER_TEXTS.filter(Boolean))])('is fully Hebrew: %s', (text) => {
  // What may stay in Latin letters: names and settings.
  const rest = he(text).replace(/SEC_CONTACT|SEC|Alpha Vantage|Finnhub|Yahoo Finance|Twelve Data|ALPHAVANTAGE_API_KEY|GEMINI_API_KEY|GEMINI_MODEL|Gemini|API|AI|\.env\.local|Nebius|Yandex/g, '');
  expect(rest).not.toMatch(/[A-Za-z]/);
  expect(rest === '' || /[א-ת]/.test(rest) || text === 'Alpha Vantage').toBe(true);
});

test('a note that has no translation stays readable in English', () => {
  expect(he('Something new happened.')).toBe('Something new happened.');
});

test.each(SERVER_TEXTS.filter((text) => text?.includes('.env.local')))('names the setting on a line of its own: %s', (text) => {
  const [sentence, setting, ...more] = he(text!).split('\n');
  expect(sentence).not.toMatch(/_|\.env/);
  expect(setting).toMatch(/^\.env\.local: [A-Z_]+$/);
  expect(more).toEqual([]);
});
