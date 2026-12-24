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
  company: 'Company',
  price: 'Price',
  revenueGrowth: 'Revenue growth YoY',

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
  dialogContext: (ticker: string, view: 'quarterly' | 'annual') => `${ticker}, ${view}`,
  close: 'Close',
  otherCharts: 'Other charts',
  previous: 'Previous',
  next: 'Next',

  loadingCompany: 'Loading company data…',
  pageFailed: 'This page could not be loaded',
  pageFailedBody: 'The company data is not available right now. Try again in a moment.',
  tryAgain: 'Try again',
  notFound: 'Company not found',
  notFoundBody: (ticker: string) => `We could not find "${ticker}". Check the symbol and try again.`,
  setupNeeded: 'One setting is missing',
  setupNeededBody: 'The SEC gives its data only to programs that say who is asking. Add this line, with your own name and '
    + 'email address, to the file .env.local in the project folder, then stop the dashboard and start it again.',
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
  company: 'חברה',
  price: 'מחיר',
  revenueGrowth: 'צמיחת הכנסות שנתית (YoY)',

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
  dialogContext: (ticker, view) => `${ticker}, תצוגה ${view === 'annual' ? 'שנתית' : 'רבעונית'}`,
  close: 'סגירה',
  otherCharts: 'גרפים נוספים',
  previous: 'הקודם',
  next: 'הבא',

  loadingCompany: 'טוען את נתוני החברה…',
  pageFailed: 'לא ניתן היה לטעון את העמוד',
  pageFailedBody: 'נתוני החברה לא זמינים כרגע. אפשר לנסות שוב בעוד רגע.',
  tryAgain: 'ניסיון נוסף',
  notFound: 'החברה לא נמצאה',
  notFoundBody: (ticker) => `לא מצאנו את "${ticker}". אפשר לבדוק את הסימול ולנסות שוב.`,
  setupNeeded: 'חסרה הגדרה אחת',
  setupNeededBody: isolateLatin('ה-SEC נותן נתונים רק לתוכנות שאומרות מי מבקש אותם. צריך להוסיף את השורה הזאת, עם שם וכתובת מייל אמיתיים, '
    + 'לקובץ .env.local בתיקיית הפרויקט, ואז לעצור את הדשבורד ולהפעיל אותו שוב.'),
};

export const MESSAGES: Record<Lang, Messages> = { en, he };
