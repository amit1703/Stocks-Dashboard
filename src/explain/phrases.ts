import { METRIC_LABELS, type MetricId } from '@/src/contract/ids';
import type { Lang } from '@/src/i18n/lang';

export type View = 'quarterly' | 'annual';
export type Since = 'yearAgo' | 'lastQuarter' | 'previousYear';
export type Pace = 'faster' | 'slower' | 'steady' | 'declineEasing' | 'declineSteeper' | 'declineSteady' | 'growingAgain' | 'startedToShrink';

/** The wording of one language. Figures arrive already formatted; which sentences to use is decided in sentences.ts. */
export interface Phrases {
  value(metric: MetricId, shown: string, period: string, view: View, isNegative: boolean): string;
  multiple(metric: MetricId, shown: string, lastQuarter: string | null): string;
  /** `amount` is null for a change too small to mention. */
  change(direction: 'up' | 'down', amount: string | null, unit: 'pct' | 'pp', since: Since): string;
  joinChanges(changes: string[]): string;
  earlier(metric: MetricId, shown: string, since: Since): string;
  /** In how many of the last eight quarters the figure grew. */
  streak(metric: MetricId, grew: number): string;
  possibleSplit: string;
  pace: Record<Pace, string>;
  headings: {
    quarterly: string; annual: string; definition: string; calculation: string; whyItMatters: string; watchFor: string;
  };
}

const PLURAL: MetricId[] = ['sharesDiluted', 'cashAndInvestments', 'shortTermInvestments'];
const isPlural = (metric: MetricId) => PLURAL.includes(metric);
const SINCE_EN: Record<Since, string> = { yearAgo: 'a year ago', lastQuarter: 'last quarter', previousYear: 'the previous year' };

const en: Phrases = {
  value: (metric, shown, period, _view, isNegative) =>
    `${METRIC_LABELS[metric]} ${isPlural(metric) ? 'were' : 'was'} ${isNegative ? 'negative at ' : ''}${shown} in ${period}`,
  // A multiple uses today's price, so it does not belong to the period the way revenue does.
  multiple: (metric, shown, lastQuarter) =>
    `${METRIC_LABELS[metric]} is ${shown} at the current share price${lastQuarter ? `, using the four quarters through ${lastQuarter}` : ''}.`,
  change: (direction, amount, unit, since) =>
    amount === null ? `flat from ${SINCE_EN[since]}` : `${direction} ${amount}${unit === 'pp' ? ' points' : '%'} from ${SINCE_EN[since]}`,
  joinChanges: (changes) => changes.join(' and '),
  earlier: (metric, shown, since) =>
    `${since === 'lastQuarter' ? 'Last quarter' : 'A year earlier'} ${isPlural(metric) ? 'they were' : 'it was'} ${shown}.`,
  streak: (metric, grew) => `${isPlural(metric) ? 'They have' : 'It has'} grown year over year in ${grew} of the last 8 quarters.`,
  possibleSplit: 'A recent jump of more than 40% may be a stock split that is not adjusted for here, so the changes are left out.',
  pace: {
    faster: 'Growth is speeding up.',
    slower: 'Growth is slowing down.',
    steady: 'Growth is steady.',
    declineEasing: 'The decline is easing.',
    declineSteeper: 'The decline is getting steeper.',
    declineSteady: 'The decline is steady.',
    growingAgain: 'Revenue is growing again.',
    startedToShrink: 'Revenue has started to shrink.',
  },
  headings: {
    quarterly: 'This quarter', annual: 'This year', definition: 'What it is',
    calculation: 'How it is calculated', whyItMatters: 'Why it matters', watchFor: 'What to watch for',
  },
};

// Hebrew verbs and pronouns follow the gender and number of the subject.
const FORMS = {
  ms: { stood: 'עמד', was: 'היה', pronoun: 'הוא' },
  fs: { stood: 'עמדה', was: 'הייתה', pronoun: 'היא' },
  mp: { stood: 'עמדו', was: 'היו', pronoun: 'הם' },
  fp: { stood: 'עמדו', was: 'היו', pronoun: 'הן' },
};
const SUBJECTS: Record<MetricId, [subject: string, form: keyof typeof FORMS]> = {
  revenue: ['ההכנסות', 'fp'],
  costOfRevenue: ['עלות ההכנסות', 'fs'],
  grossProfit: ['הרווח הגולמי', 'ms'],
  operatingIncome: ['הרווח התפעולי', 'ms'],
  netIncome: ['הרווח הנקי', 'ms'],
  epsDiluted: ['הרווח המדולל למניה', 'ms'],
  sharesDiluted: ['מספר המניות המדולל', 'ms'],
  operatingCashFlow: ['התזרים מפעילות שוטפת', 'ms'],
  capex: ['ההשקעות ההוניות', 'fp'],
  rnd: ['ההוצאה על מחקר ופיתוח', 'fs'],
  sbc: ['התגמול מבוסס המניות', 'ms'],
  cash: ['המזומן', 'ms'],
  shortTermInvestments: ['ההשקעות לטווח קצר', 'fp'],
  totalDebt: ['סך החוב', 'ms'],
  inventory: ['המלאי', 'ms'],
  freeCashFlow: ['תזרים המזומנים החופשי', 'ms'],
  revenueGrowthYoY: ['קצב הצמיחה השנתי של ההכנסות', 'ms'],
  revenueGrowthQoQ: ['קצב הצמיחה הרבעוני של ההכנסות', 'ms'],
  grossMargin: ['שולי הרווח הגולמי', 'mp'],
  operatingMargin: ['שולי הרווח התפעולי', 'mp'],
  netMargin: ['שולי הרווח הנקי', 'mp'],
  fcfMargin: ['התזרים החופשי כאחוז מההכנסות', 'ms'],
  capexPctRevenue: ['שיעור ההשקעות ההוניות מההכנסות', 'ms'],
  rndPctRevenue: ['שיעור המחקר והפיתוח מההכנסות', 'ms'],
  sbcPctRevenue: ['שיעור התגמול במניות מההכנסות', 'ms'],
  cashAndInvestments: ['המזומן וההשקעות לטווח קצר', 'mp'],
  inventoryGrowthYoY: ['קצב הגידול השנתי של המלאי', 'ms'],
  pe: ['מכפיל הרווח (P/E)', 'ms'],
  ps: ['מכפיל המכירות (P/S)', 'ms'],
  pfcf: ['מכפיל התזרים החופשי (P/FCF)', 'ms'],
};
const SINCE_HE: Record<Since, string> = {
  yearAgo: 'הרבעון המקביל אשתקד', lastQuarter: 'הרבעון הקודם', previousYear: 'השנה הקודמת',
};
const EARLIER_HE: Record<Since, string> = {
  yearAgo: 'ברבעון המקביל אשתקד', lastQuarter: 'ברבעון הקודם', previousYear: 'בשנה הקודמת',
};

function hebrewStreak(grew: number): string {
  const since = 'לעומת הרבעון המקביל בשנה שלפניו';
  if (grew === 0) return `באף אחד משמונת הרבעונים האחרונים לא נרשמה עלייה ${since}.`;
  const count = grew === 8 ? 'בכל' : grew === 1 ? 'רק באחד מתוך' : `ב-${grew} מתוך`;
  return `${count} שמונת הרבעונים האחרונים נרשמה עלייה ${since}.`;
}

const he: Phrases = {
  value(metric, shown, period, view, isNegative) {
    const [subject, form] = SUBJECTS[metric];
    const { stood, was } = FORMS[form];
    return `${subject} ${isNegative ? `${was} שלילי ו${stood}` : stood} על ${shown} ${view === 'annual' ? 'בשנת' : 'ברבעון'} ${period}`;
  },
  multiple: (metric, shown, lastQuarter) =>
    `${SUBJECTS[metric][0]} עומד על ${shown} לפי מחיר המניה הנוכחי${lastQuarter ? `, על בסיס ארבעת הרבעונים שהסתיימו ב-${lastQuarter}` : ''}.`,
  change: (direction, amount, unit, since) =>
    amount === null
      ? `כמעט ללא שינוי לעומת ${SINCE_HE[since]}`
      : `${direction === 'up' ? 'עלייה' : 'ירידה'} של ${amount}${unit === 'pp' ? ' נקודות אחוז' : '%'} לעומת ${SINCE_HE[since]}`,
  joinChanges: (changes) => changes.join(' ו'),
  earlier(metric, shown, since) {
    const { stood, pronoun } = FORMS[SUBJECTS[metric][1]];
    return `${EARLIER_HE[since]} ${pronoun} ${stood} על ${shown}.`;
  },
  streak: (_metric, grew) => hebrewStreak(grew),
  possibleSplit: 'הייתה לאחרונה קפיצה של יותר מ-40%, וייתכן שמקורה בפיצול מניות שהנתונים כאן לא הותאמו אליו. לכן השינויים לא מוצגים.',
  pace: {
    faster: 'קצב הצמיחה עולה.',
    slower: 'קצב הצמיחה יורד.',
    steady: 'קצב הצמיחה יציב.',
    declineEasing: 'הירידה מתמתנת.',
    declineSteeper: 'הירידה מחריפה.',
    declineSteady: 'קצב הירידה יציב.',
    growingAgain: 'ההכנסות חזרו לגדול.',
    startedToShrink: 'ההכנסות התחילו לרדת.',
  },
  headings: {
    quarterly: 'הרבעון הזה', annual: 'השנה הזאת', definition: 'מה זה',
    calculation: 'איך מחשבים', whyItMatters: 'למה זה חשוב', watchFor: 'למה לשים לב',
  },
};

export const PHRASES: Record<Lang, Phrases> = { en, he };
