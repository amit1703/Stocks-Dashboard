import { METRIC_LABELS, type MetricId } from '@/src/contract/ids';
import { LIMIT_REACHED } from '@/src/ai/spending';
import { isolateLatin, settingLine } from './bidi';
import { formatDate, metricLabel } from './labels';
import type { Lang } from './lang';

const DATE = String.raw`([A-Z][a-z]{2} \d{1,2}, \d{4})`;
const PERIOD = String.raw`((?:Q\d )?FY\d{2})`;

// Inside a sentence, where a comma would read as the next item of a list.
const inText = (labels: string) => labels.replace(/Q(\d) FY(\d\d)/g, 'רבעון $1 של 20$2').replace(/FY(\d\d)/g, '20$1');
const since = (label: string) => (label.startsWith('Q') ? `מ${inText(label)}` : `מ-${inText(label)}`);
const hebrewDate = (date: string) => formatDate(new Date(`${date} UTC`).toISOString(), 'he');
const metricByLabel = new Map(Object.entries(METRIC_LABELS).map(([id, label]) => [label, id as MetricId]));
const hebrewMetrics = (labels: string) => labels.split(', ')
  .map((label) => (metricByLabel.has(label) ? metricLabel(metricByLabel.get(label)!, 'he') : label)).join(', ');

type Rule = [english: string, hebrew: string | ((...groups: string[]) => string)];

// The page data arrives in English. These are the sentences that src/metrics/view.ts, src/server/ and
// data/overrides.json put in it; notes.test.ts lists them. A string without a function is matched literally.
const RULES: Rule[] = [
  // Cards
  [`Complete data is available for ${PERIOD} only.`, (p) => `נתונים מלאים קיימים רק עבור ${inText(p)}.`],
  [`Complete data is available from ${PERIOD} to ${PERIOD} only.`, (a, b) => `נתונים מלאים קיימים רק ${since(a)} עד ${inText(b)}.`],
  [`Data runs from ${PERIOD} to ${PERIOD}, with (\\d+) of (\\d+) periods incomplete.`,
    (a, b, n, all) => `הנתונים הם ${since(a)} עד ${inText(b)}, וב-${n} מתוך ${all} התקופות חסר חלק מהם.`],
  ['No figure was published for (.+?) in ((?:Q\\d )?FY\\d{2}(?:, (?:Q\\d )?FY\\d{2})*)\\.', (names, list) => `לא פורסם נתון של ${hebrewMetrics(names)} עבור ${inText(list)}.`],
  // The wording of pages stored before the measure was named.
  ['Missing: ([^.]+)\\.', (list) => `חסר: ${inText(list)}.`],
  ['Not reported: ([^.]+)\\.', (list) => `לא דווח: ${hebrewMetrics(list)}.`],
  ['Not enough history yet: ([^.]+)\\.', (list) => `עדיין אין מספיק היסטוריה: ${hebrewMetrics(list)}.`],
  ['The backlog is small next to revenue, so it is not shown.', 'צבר ההזמנות קטן לעומת ההכנסות, ולכן הוא לא מוצג.'],
  ['Some figures are missing in every period.', 'בכל תקופה חסרים חלק מהנתונים.'],
  ['There is not enough history to show this yet.', 'עדיין אין מספיק היסטוריה כדי להציג את זה.'],
  ['No quarterly figures are available for this company.', 'אין נתונים רבעוניים לחברה הזאת.'],
  ['No annual figures are available for this company.', 'אין נתונים שנתיים לחברה הזאת.'],
  ['Valuation is hidden for companies that do not report in US dollars.', 'המכפילים מוסתרים בחברות שלא מדווחות בדולרים.'],
  ['Valuation needs four quarters of results.', 'כדי לחשב מכפילים צריך תוצאות של ארבעה רבעונים.'],
  ['Valuation is shown only for common shares.', 'המכפילים מוצגים רק למניות רגילות.'],
  ['The share price is not available right now.', 'מחיר המניה לא זמין כרגע.'],
  ['Alpha Vantage does not provide EPS.', 'ב-Alpha Vantage אין נתוני רווח למניה.'],
  // Notices
  ['Quarterly EPS is empty because Alpha Vantage, the source of these quarters, does not include it in its statements. '
    + 'The annual view has EPS from the SEC. Quarterly share counts are shares outstanding, not diluted shares.',
    'הרווח למניה הרבעוני ריק, כי הרבעונים האלה מגיעים מ-Alpha Vantage, והדוחות שם לא כוללים אותו. '
    + 'בתצוגה השנתית הוא מוצג לפי נתוני ה-SEC. מספר המניות הרבעוני הוא מספר המניות הקיימות, ללא דילול.'],
  ['The SEC has no financial statements for this symbol. It may be a fund, or a company that listed recently.',
    'אין ב-SEC דוחות כספיים לסימול הזה. ייתכן שזו קרן, או חברה שהונפקה לאחרונה.'],
  ['Quarterly data is not available for this company because it reports to the SEC only once a year.',
    'אין נתונים רבעוניים לחברה הזאת, כי היא מדווחת ל-SEC רק פעם בשנה.'],
  ['Quarterly data is hidden because it is in another currency than the annual reports.',
    'הנתונים הרבעוניים מוסתרים, כי הם במטבע אחר מהדוחות השנתיים.'],
  ['This is a financial company, so only the figures that fit one are shown. Gross and operating margin, free cash flow, '
    + 'and cash against debt are left out, because interest and customer money are part of its business.',
    'זו חברה פיננסית, ולכן מוצגים רק הנתונים שמתאימים לה. שולי רווח גולמי ותפעולי, תזרים חופשי ומזומן מול חוב לא מוצגים, '
    + 'כי ריבית וכספי לקוחות הם חלק מהעסק שלה.'],
  ['Not shown for a financial company.', 'לא מוצג בחברה פיננסית.'],
  ['Gross and operating margin do not fit a financial company.', 'שולי רווח גולמי ותפעולי לא מתאימים לחברה פיננסית.'],
  ['Some share figures may not be adjusted for a stock split.', 'ייתכן שחלק מנתוני המניות לא הותאמו לפיצול מניות.'],
  [`The latest figures available for this company are for the period that ended on ${DATE}\\. It may have published newer reports.`,
    (d) => `הנתונים האחרונים שיש לחברה הזאת הם לתקופה שהסתיימה ב-${hebrewDate(d)}. ייתכן שהיא פרסמה מאז דוחות חדשים יותר.`],
  ['Add ALPHAVANTAGE_API_KEY to .env.local to see quarters.', `כדי לראות רבעונים צריך להוסיף מפתח לקובץ ההגדרות.${settingLine('ALPHAVANTAGE_API_KEY')}`],
  ['Alpha Vantage could not provide quarters right now: its daily limit may be used up. Try again tomorrow.',
    'לא התקבלו כרגע רבעונים מ-Alpha Vantage. ייתכן שהמכסה היומית נגמרה, ואפשר לנסות שוב מחר.'],
  ['Alpha Vantage has no quarters for it either.', 'גם ב-Alpha Vantage אין רבעונים שלה.'],
  [`Quarterly figures were last updated on ${DATE}\\.`, (d) => `הנתונים הרבעוניים עודכנו לאחרונה ב-${hebrewDate(d)}.`],
  [`The share price could not be updated. It is from ${DATE}\\.`, (d) => `לא ניתן היה לעדכן את מחיר המניה. המחיר המוצג הוא מ-${hebrewDate(d)}.`],
  [`The SEC could not be reached. These figures were last updated on ${DATE}\\.`,
    (d) => `לא ניתן היה להתחבר ל-SEC. הנתונים האלה עודכנו לאחרונה ב-${hebrewDate(d)}.`],
  ['Figures before the mid-2024 separation from Yandex describe a different business and are hidden.',
    'הנתונים מלפני ההיפרדות מ-Yandex באמצע 2024 מתארים עסק אחר, ולכן הם מוסתרים.'],
  ['Nebius reports cost of revenue excluding depreciation, so its gross margin looks higher than that of companies that include it.',
    'ב-Nebius עלות ההכנסות מדווחת בלי פחת, ולכן שולי הרווח הגולמי שלה נראים גבוהים יותר מאשר בחברות שכוללות אותו.'],
  ['These are sample prices, not real ones.', 'אלה מחירים לדוגמה, לא מחירים אמיתיים.'],
  // The Technical screen
  [`Prices could not be updated\\. Showing those of ${DATE}\\.`, (d) => `לא ניתן היה לעדכן את המחירים. מוצגים המחירים מ-${hebrewDate(d)}.`],
  ['Yahoo Finance did not answer, so these prices are from Twelve Data.', 'לא התקבלה תשובה מ-Yahoo Finance, ולכן המחירים כאן מגיעים מ-Twelve Data.'],
  ['The 200-day average needs 200 days of trading; this stock has (\\d+)\\.', (n) => `לממוצע 200 יום צריך 200 ימי מסחר, ולמניה הזאת יש ${n}.`],
  ['The 200-week average needs 200 weeks of trading; this stock has (\\d+)\\.', (n) => `לממוצע 200 שבועות צריך 200 שבועות מסחר, ולמניה הזאת יש ${n}.`],
  // News sources
  ['Could not be reached.', 'לא ניתן היה להתחבר.'],
  ['Some of it could not be loaded.', 'חלק מהחדשות לא נטענו.'],
  ['Add SEC_CONTACT to .env.local to see filings.', `כדי לראות דיווחים צריך להוסיף פרטי קשר לקובץ ההגדרות.${settingLine('SEC_CONTACT')}`],
  ['Some companies in the watchlist are not in the SEC list.', 'חלק מהחברות ברשימת המעקב לא מופיעות ברשימה של ה-SEC.'],
  // Summaries and translations of the news
  ['Add GEMINI_API_KEY to .env.local to see AI summaries and Hebrew headlines.', `כדי לראות סיכומים וכותרות בעברית צריך להוסיף מפתח לקובץ ההגדרות.${settingLine('GEMINI_API_KEY')}`],
  ['Gemini did not accept the key. Check GEMINI_API_KEY in .env.local.', `המפתח של Gemini לא התקבל. צריך לבדוק אותו בקובץ ההגדרות.${settingLine('GEMINI_API_KEY')}`],
  ['The credit of the Gemini key is used up. Add credit, or put a free key in GEMINI_API_KEY in .env.local.', `הקרדיט של המפתח של Gemini נגמר. אפשר להוסיף קרדיט, או לשים מפתח חינמי בקובץ ההגדרות.${settingLine('GEMINI_API_KEY')}`],
  ['Gemini does not offer this model. Check GEMINI_MODEL in .env.local.', `המודל הזה לא זמין ב-Gemini. צריך לבדוק את שמו בקובץ ההגדרות.${settingLine('GEMINI_MODEL')}`],
  ['The Gemini limit is used up for now. Try again later.', 'המכסה של Gemini נגמרה כרגע. אפשר לנסות שוב מאוחר יותר.'],
  [LIMIT_REACHED, 'הגענו לגבול ההוצאות החודשי של ה-AI.'],
  ['Gemini answered in English instead of Hebrew.', 'Gemini ענה באנגלית במקום בעברית.'],
  ['Gemini could not be reached.', 'לא ניתן היה להתחבר ל-Gemini.'],
  ["The company's own report on these results could not be read.", 'לא ניתן היה לקרוא את הדוח שהחברה פרסמה על התוצאות האלה.'],
  ['Gemini gave no usable answer.', 'לא התקבלה תשובה תקינה מ-Gemini.'],
  // The videos of the Investors screen
  ['Add GEMINI_API_KEY to .env.local to see what is said in the videos.', `כדי לראות מה נאמר בסרטונים צריך להוסיף מפתח לקובץ ההגדרות.${settingLine('GEMINI_API_KEY')}`],
  ['The daily number of videos was reached. The others will be summarized tomorrow.', 'הגענו למספר הסרטונים היומי. האחרים יסוכמו מחר.'],
  ['The general picture could not be updated, so it is an older one.', 'לא ניתן היה לעדכן את התמונה הכללית, ולכן מוצגת תמונה ישנה יותר.'],
  ['Some channels could not be checked.', 'חלק מהערוצים לא נבדקו.'],
  // Sources
  ['SEC filings \\(([^)]+)\\)', () => 'הדוחות הרשמיים של החברה'],
  ['Company results releases (6-K)', 'הודעות של החברה על תוצאותיה'],
];

const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const compiled = RULES.map(([english, hebrew]) => ({
  pattern: new RegExp(typeof hebrew === 'string' ? literal(english) : english, 'g'),
  replace: (...args: unknown[]) => (typeof hebrew === 'string' ? hebrew : hebrew(...(args.slice(1) as string[]))),
}));

/** A note, notice or source name from the page data. One without a translation is shown in English. */
export function translateNote(text: string, lang: Lang): string {
  if (lang === 'en') return text;
  return isolateLatin(compiled.reduce((result, { pattern, replace }) => result.replace(pattern, replace), text));
}
