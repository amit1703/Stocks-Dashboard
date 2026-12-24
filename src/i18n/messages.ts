import type { NewsSourceId } from '@/src/news/types';
import type { PointFlag } from '@/src/contract/types';
import { isolateLatin } from './bidi';
import type { Lang } from './lang';

/** The text of the interface. Explanations are in content/, and sentences about the figures in src/explain/phrases.ts. */
const en = {
  appName: 'Fundamentals',
  appDescription: 'Quarterly fundamentals of US-listed companies, explained in plain English.',
  glossary: 'Glossary',
  glossaryEmpty: 'The glossary is being written.',

  search: 'Search ticker or company',
  companies: 'Companies',
  searching: 'Searching…',
  noCompanyFound: 'No company found',
  searchNeedsSetup: 'Set SEC_CONTACT in .env.local, then restart the dashboard',
  searchFailed: 'Search is not available right now',

  watchlist: 'Watchlist',
  watchlistIntro: 'The companies you follow, with the growth of their latest reported results. Open one to see its numbers quarter by quarter.',
  watchlistEmpty: 'Your watchlist is empty. Search for a company to add it.',
  watchlistFailed: 'Could not load your watchlist. Reload the page to try again.',
  watchlistRemove: (ticker: string) => `Remove ${ticker} from watchlist`,
  watchlistRemoveFailed: (ticker: string) => `Could not remove ${ticker}. Try again.`,
  watchlistUpdateFailed: 'Could not update the watchlist. Try again.',
  addToWatchlist: 'Add to watchlist',
  inWatchlist: 'In watchlist',
  loading: 'Loading…',
  price: 'Price',
  revenueGrowth: 'Revenue growth YoY',
  revenueTrend: 'Revenue over the last periods',
  watchlistResults: (period: string, revenue: string) => `${period} · revenue ${revenue}`,

  priceAsOf: (date: string) => `Price as of ${date}`,
  priceMissing: 'Price not available',
  chartGroups: 'Chart groups',
  groups: {
    growth: 'Growth', profitability: 'Profitability', cash: 'Cash and investment',
    balance: 'Balance sheet and shares', price: 'Price against results',
  },
  period: 'Period',
  range: 'Range',
  views: { quarterly: 'Quarterly', annual: 'Annual' },
  ranges: { 20: '5Y', 12: '3Y', 4: '1Y' },
  changes: { qoq: 'QoQ', yoy: 'YoY' },
  points: 'pp',
  flags: {
    derived: 'Calculated from year-to-date figures',
    splitAdjusted: 'Adjusted for stock split',
    possibleSplit: 'Possible unadjusted stock split',
  } satisfies Record<PointFlag, string>,
  source: (name: string) => `Source: ${name}`,
  notAvailable: 'Not available for this company.',
  noDataInRange: 'No data in this range.',
  notReported: 'Not reported by this company',
  valuationBasis: (price: string) => `Trailing twelve months at ${price}`,
  allFigures: 'All figures',

  whatItShows: 'What it shows',
  learnMore: 'Learn more',
  learnMoreAbout: (title: string) => `Learn more about ${title}`,
  forThisKind: 'For this kind of company',
  backTo: (ticker: string) => `Back to ${ticker}`,
  keyFigures: 'Key figures',
  stats: {
    latest: 'Latest', yearEarlier: 'A year earlier', previousYear: 'The previous year',
    highest: 'Highest in this range', lowest: 'Lowest in this range', lastFour: 'Last four quarters together',
  },
  fullExplanation: 'The full explanation',
  eachOnItsOwn: 'Each measure on its own',
  termsOnPage: 'Terms on this page',
  otherCharts: 'Other charts',
  previous: 'Previous',
  next: 'Next',

  goToNews: 'Go to news',
  news: 'News',
  newsIntro: 'Your companies, the economy, politics and AI. Every line links to its source.',
  newsUpdated: (time: string) => `Updated ${time}`,
  updating: 'Updating…',
  refresh: 'Refresh',
  newsAbout: 'Show news about',
  newsFilters: { all: 'All', stocks: 'My stocks', macro: 'Macro', ai: 'AI' },
  newsSummary: 'Summary',
  newsSummaryMade: (time: string) => `Written by AI from headlines and short descriptions, ${time}. Check the source before relying on it.`,
  newsSummaryWorking: 'Writing a summary…',
  newsTranslating: 'Translating headlines…',
  newsTranslated: 'Headlines translated by AI.',
  newsShowOriginal: 'Show the original',
  newsShowTranslation: 'Show the translation',
  newsFailed: 'The news could not be updated. Try again.',
  newsEmpty: 'No news here from the last 7 days.',
  newsNew: 'New since your last visit',
  newsEarlier: 'Earlier',
  newsLatest: 'Latest',
  newsFilings: 'Older company filings',
  newsAlsoIn: (count: number) => `Also in ${count} more`,
  showFewer: 'Show fewer',
  showMore: (count: number) => `Show ${count} more`,
  newsSources: {
    sec: 'SEC filings', finnhub: 'Finnhub', yahoo: 'Yahoo Finance', fed: 'Federal Reserve',
    nvidia: 'Nvidia newsroom', trump: "Trump's posts", marketwatch: 'MarketWatch',
  } satisfies Record<NewsSourceId, string>,

  loadingCompany: 'Loading company data…',
  pageFailed: 'This page could not be loaded',
  pageFailedBody: 'The company data is not available right now. Try again in a moment.',
  tryAgain: 'Try again',
  notFound: 'Company not found',
  notFoundBody: (ticker: string) => `We could not find "${ticker}". Check the symbol and try again.`,
  setupNeeded: 'One setting is missing',
  setupNeededBody: 'The SEC gives its data only to programs that say who is asking. Add this line, with your own name and '
    + 'email address, to the file .env.local in the project folder, then stop the dashboard and start it again.',

  // The Technical screen. Each part is edited by one workstream of docs/superpowers/plans/2026-12-24-technical-screen.md.
  technical: {
    // Workstream D: the chart page.
    chart: {},
    // Workstream E: the menu, the list and the explanations.
    shell: {},
    // Workstream F: the AI opinion.
    opinion: {},
  },
};

export type Messages = typeof en;

const he: Messages = {
  appName: 'ניתוח פונדמנטלי',
  appDescription: 'הנתונים הרבעוניים של חברות שנסחרות בארה״ב, עם הסברים בשפה פשוטה.',
  glossary: 'מילון מונחים',
  glossaryEmpty: 'המילון עדיין בכתיבה.',

  search: 'חיפוש לפי סימול או שם חברה',
  companies: 'חברות',
  searching: 'מחפש…',
  noCompanyFound: 'לא נמצאה חברה',
  searchNeedsSetup: isolateLatin('צריך להגדיר SEC_CONTACT בקובץ .env.local ולהפעיל מחדש את הדשבורד'),
  searchFailed: 'החיפוש לא זמין כרגע',

  watchlist: 'רשימת מעקב',
  watchlistIntro: 'החברות שבמעקב, עם קצב הצמיחה בתוצאות האחרונות שלהן. לחיצה על חברה פותחת את המספרים שלה, רבעון אחרי רבעון.',
  watchlistEmpty: 'רשימת המעקב ריקה. אפשר לחפש חברה ולהוסיף אותה.',
  watchlistFailed: 'לא ניתן היה לטעון את רשימת המעקב. אפשר לרענן את העמוד ולנסות שוב.',
  watchlistRemove: (ticker) => `הסרת ${ticker} מרשימת המעקב`,
  watchlistRemoveFailed: (ticker) => `לא ניתן היה להסיר את ${ticker}. אפשר לנסות שוב.`,
  watchlistUpdateFailed: 'לא ניתן היה לעדכן את רשימת המעקב. אפשר לנסות שוב.',
  addToWatchlist: 'הוספה למעקב',
  inWatchlist: 'במעקב',
  loading: 'טוען…',
  price: 'מחיר',
  revenueGrowth: 'צמיחת הכנסות שנתית (YoY)',
  revenueTrend: 'ההכנסות בתקופות האחרונות',
  watchlistResults: (period, revenue) => `${period} · הכנסות ${revenue}`,

  priceAsOf: (date) => `המחיר נכון ל-${date}`,
  priceMissing: 'המחיר לא זמין',
  chartGroups: 'קבוצות גרפים',
  groups: {
    growth: 'צמיחה', profitability: 'רווחיות', cash: 'מזומן והשקעות',
    balance: 'מאזן ומניות', price: 'המחיר מול התוצאות',
  },
  period: 'תקופה',
  range: 'טווח',
  views: { quarterly: 'רבעוני', annual: 'שנתי' },
  ranges: { 20: '5 שנים', 12: '3 שנים', 4: 'שנה' },
  changes: { qoq: 'רבעוני QoQ', yoy: 'שנתי YoY' },
  points: 'נק׳',
  flags: {
    derived: 'חושב מנתונים מצטברים מתחילת השנה',
    splitAdjusted: 'הותאם לפיצול מניות',
    possibleSplit: 'ייתכן פיצול מניות שלא הותאם',
  },
  source: (name) => `מקור: ${name}`,
  notAvailable: 'לא זמין לחברה הזאת.',
  noDataInRange: 'אין נתונים בטווח הזה.',
  notReported: 'נתונים שהחברה לא מדווחת',
  valuationBasis: (price) => `לפי התוצאות של 12 החודשים האחרונים ומחיר מניה של ${price}`,
  allFigures: 'כל המספרים',

  whatItShows: 'מה רואים כאן',
  learnMore: 'הסבר מלא',
  learnMoreAbout: (title) => `הסבר מלא על ${title}`,
  forThisKind: 'בחברות מהסוג הזה',
  backTo: (ticker) => `חזרה ל-${ticker}`,
  keyFigures: 'מספרים מרכזיים',
  stats: {
    latest: 'הנתון האחרון', yearEarlier: 'לפני שנה', previousYear: 'בשנה הקודמת',
    highest: 'הגבוה ביותר בטווח', lowest: 'הנמוך ביותר בטווח', lastFour: 'ארבעת הרבעונים האחרונים יחד',
  },
  fullExplanation: 'ההסבר המלא',
  eachOnItsOwn: 'כל מדד בנפרד',
  termsOnPage: 'מונחים בעמוד הזה',
  otherCharts: 'גרפים נוספים',
  previous: 'הקודם',
  next: 'הבא',

  goToNews: 'מעבר לחדשות',
  news: 'חדשות',
  newsIntro: 'החברות שבמעקב, הכלכלה, הפוליטיקה ובינה מלאכותית. כל שורה מקשרת למקור שלה.',
  newsUpdated: (time) => `עודכן: ${time}`,
  updating: 'מעדכן…',
  refresh: 'רענון',
  newsAbout: 'סינון חדשות לפי נושא',
  newsFilters: { all: 'הכול', stocks: 'המניות שלי', macro: 'מאקרו', ai: 'בינה מלאכותית' },
  newsSummary: 'סיכום',
  newsSummaryMade: (time) => `נכתב על ידי AI לפי הכותרות והתקצירים (${time}). כדאי לבדוק במקור לפני שמסתמכים עליו.`,
  newsSummaryWorking: 'כותב סיכום…',
  newsTranslating: 'מתרגם כותרות…',
  newsTranslated: 'הכותרות תורגמו על ידי AI.',
  newsShowOriginal: 'להציג את המקור',
  newsShowTranslation: 'להציג את התרגום',
  newsFailed: 'לא ניתן היה לעדכן את החדשות. אפשר לנסות שוב.',
  newsEmpty: 'אין כאן חדשות מ-7 הימים האחרונים.',
  newsNew: 'חדש מאז הביקור האחרון',
  newsEarlier: 'מוקדם יותר',
  newsLatest: 'אחרונות',
  newsFilings: 'דיווחים ישנים יותר של החברות',
  newsAlsoIn: (count) => (count === 1 ? 'גם במקור נוסף אחד' : `גם ב-${count} מקורות נוספים`),
  showFewer: 'להציג פחות',
  showMore: (count) => (count === 1 ? 'להציג עוד אחת' : `להציג עוד ${count}`),
  newsSources: {
    sec: 'דיווחים ל-SEC', finnhub: 'Finnhub', yahoo: 'Yahoo Finance', fed: 'הבנק הפדרלי של ארה״ב',
    nvidia: 'חדר החדשות של Nvidia', trump: 'הפוסטים של טראמפ', marketwatch: 'MarketWatch',
  },

  loadingCompany: 'טוען את נתוני החברה…',
  pageFailed: 'לא ניתן היה לטעון את העמוד',
  pageFailedBody: 'נתוני החברה לא זמינים כרגע. אפשר לנסות שוב בעוד רגע.',
  tryAgain: 'ניסיון נוסף',
  notFound: 'החברה לא נמצאה',
  notFoundBody: (ticker) => `לא מצאנו את "${ticker}". אפשר לבדוק את הסימול ולנסות שוב.`,
  setupNeeded: 'חסרה הגדרה אחת',
  setupNeededBody: isolateLatin('ה-SEC נותן נתונים רק לתוכנות שאומרות מי מבקש אותם. צריך להוסיף את השורה הזאת, עם שם וכתובת מייל אמיתיים, '
    + 'לקובץ .env.local בתיקיית הפרויקט, ואז לעצור את הדשבורד ולהפעיל אותו שוב.'),

  // The Technical screen. Each part is edited by one workstream of docs/superpowers/plans/2026-12-24-technical-screen.md.
  technical: {
    // Workstream D: the chart page.
    chart: {},
    // Workstream E: the menu, the list and the explanations.
    shell: {},
    // Workstream F: the AI opinion.
    opinion: {},
  },
};

export const MESSAGES: Record<Lang, Messages> = { en, he };
