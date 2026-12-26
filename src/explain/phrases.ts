import { METRIC_LABELS, type MetricId } from '@/src/contract/ids';
import type { Lang } from '@/src/i18n/lang';

export type View = 'quarterly' | 'annual';
export type Pace = 'faster' | 'slower' | 'steady' | 'declineEasing' | 'declineSteeper' | 'declineSteady' | 'growingAgain' | 'startedToShrink';
export type Direction = 'up' | 'down' | 'flat';

/** The wording of one language. No sentence repeats a figure: those are in the tiles, the chart and the table. */
export interface Phrases {
  /** How the figure moved against a year ago and, in the quarterly view, against the quarter before. */
  moved(metric: MetricId, sinceYear: Direction | null, sinceQuarter: Direction | null, view: View): string;
  /** A loss or cash burn; `change` says whether it grew ('up') since a year ago. */
  negative(metric: 'netIncome' | 'freeCashFlow', change: Direction | null, view: View): string;
  turnedPositive(metric: 'netIncome' | 'freeCashFlow', view: View): string;
  cashAgainstDebt: Record<'more' | 'less' | 'even', string>;
  inventoryAgainstRevenue: Record<'faster' | 'slower' | 'same', string>;
  /** In how many of the last eight quarters the figure grew. */
  streak(metric: MetricId, grew: number): string;
  possibleSplit: string;
  pace: Record<Pace, string>;
  headings: { definition: string; calculation: string; whyItMatters: string; watchFor: string };
}

const PLURAL: MetricId[] = ['sharesDiluted', 'cashAndInvestments', 'shortTermInvestments'];
const isPlural = (metric: MetricId) => PLURAL.includes(metric);

/** The two comparisons in one sentence. `verb` words a direction, and each language joins the parts its own way. */
function compare(
  subject: string, verb: (direction: Direction) => string, year: string, quarter: string, words: { and: string; also: string; but: string },
  sinceYear: Direction | null, sinceQuarter: Direction | null,
): string {
  if (sinceYear === null) return `${subject} ${verb(sinceQuarter!)} ${quarter}.`;
  const first = `${subject} ${verb(sinceYear)} ${year}`;
  if (sinceQuarter === null) return `${first}.`;
  if (sinceQuarter === sinceYear) return `${first}${words.and}${quarter}.`;
  return `${first}${sinceQuarter === 'flat' ? words.also : words.but}${verb(sinceQuarter)} ${quarter}.`;
}

const en: Phrases = {
  moved: (metric, sinceYear, sinceQuarter, view) => compare(
    METRIC_LABELS[metric], (d) => ({ up: 'rose', down: 'fell', flat: 'barely changed' })[d],
    view === 'annual' ? 'from the previous year' : 'from a year ago', 'from last quarter',
    { and: ' and ', also: ' and ', but: ', but ' }, sinceYear, sinceQuarter),
  negative: (metric, change, view) => {
    const than = view === 'annual' ? 'the previous year' : 'a year ago';
    if (metric === 'netIncome') {
      return `The company is losing money${change === null ? '' : change === 'flat' ? `, about as much as ${than}` : `, ${change === 'up' ? 'more' : 'less'} than ${than}`}.`;
    }
    return `The company is spending more cash than it makes${change === null ? '' : change === 'flat' ? `, and the gap is about the same as ${than}` : `, and the gap is ${change === 'up' ? 'larger' : 'smaller'} than ${than}`}.`;
  },
  turnedPositive: (metric, view) => {
    const before = view === 'annual' ? 'the previous year' : 'a year ago';
    return metric === 'netIncome' ? `The company makes a profit, after a loss ${before}.` : `Free cash flow is positive, after being negative ${before}.`;
  },
  cashAgainstDebt: { more: 'The company has more cash than debt.', less: 'The company has more debt than cash.', even: 'The company has about as much cash as debt.' },
  inventoryAgainstRevenue: {
    faster: 'Inventory is growing faster than revenue.', slower: 'Inventory is growing more slowly than revenue.', same: 'Inventory and revenue are growing at about the same pace.',
  },
  streak: (metric, grew) => `${isPlural(metric) ? 'They have' : 'It has'} grown year over year in ${grew} of the last 8 quarters.`,
  possibleSplit: 'A recent jump of more than 40% may be a stock split that is not adjusted for here, so changes are not described.',
  pace: {
    faster: 'Growth is speeding up.',
    slower: 'Growth is slowing down.',
    steady: 'Growth is almost unchanged.',
    declineEasing: 'The decline is easing.',
    declineSteeper: 'The decline is getting steeper.',
    declineSteady: 'The decline is almost unchanged.',
    growingAgain: 'Revenue is growing again.',
    startedToShrink: 'Revenue has started to shrink.',
  },
  headings: {
    definition: 'What it is', calculation: 'How it is calculated', whyItMatters: 'Why it matters', watchFor: 'What to watch for',
  },
};

// Hebrew verbs follow the gender and number of the subject.
const FORMS = {
  ms: { up: 'עלה', down: 'ירד', flat: 'כמעט לא השתנה' },
  fs: { up: 'עלתה', down: 'ירדה', flat: 'כמעט לא השתנתה' },
  mp: { up: 'עלו', down: 'ירדו', flat: 'כמעט לא השתנו' },
  fp: { up: 'עלו', down: 'ירדו', flat: 'כמעט לא השתנו' },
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
  backlog: ['צבר ההזמנות', 'ms'],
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
  pe: ['מכפיל הרווח', 'ms'],
  ps: ['מכפיל המכירות', 'ms'],
  pfcf: ['מכפיל התזרים החופשי', 'ms'],
};

function hebrewStreak(grew: number): string {
  const since = 'לעומת הרבעון המקביל בשנה שלפניו';
  if (grew === 0) return `באף אחד משמונת הרבעונים האחרונים לא נרשמה עלייה ${since}.`;
  const count = grew === 8 ? 'בכל' : grew === 1 ? 'רק באחד מתוך' : `ב-${grew} מתוך`;
  return `${count} שמונת הרבעונים האחרונים נרשמה עלייה ${since}.`;
}

const he: Phrases = {
  moved: (metric, sinceYear, sinceQuarter, view) => compare(
    SUBJECTS[metric][0], (d) => FORMS[SUBJECTS[metric][1]][d],
    view === 'annual' ? 'לעומת השנה הקודמת' : 'לעומת אותו רבעון אשתקד', 'לעומת הרבעון הקודם',
    { and: ' וגם ', also: ', ו', but: ', אבל ' }, sinceYear, sinceQuarter),
  negative: (metric, change, view) => {
    const than = view === 'annual' ? 'בשנה הקודמת' : 'באותו רבעון אשתקד';
    const size = change === null ? '' : `, ו${metric === 'netIncome' ? 'ההפסד' : 'הפער'} ${change === 'flat' ? `דומה לזה ש${than}` : `${change === 'up' ? 'גדול' : 'קטן'} יותר מאשר ${than}`}`;
    return `${metric === 'netIncome' ? 'החברה מפסידה כסף' : 'החברה מוציאה יותר מזומן ממה שהיא מייצרת'}${size}.`;
  },
  turnedPositive: (metric, view) => {
    const before = view === 'annual' ? 'בשנה הקודמת' : 'באותו רבעון אשתקד';
    return metric === 'netIncome' ? `החברה מרוויחה, אחרי הפסד ${before}.` : `תזרים המזומנים החופשי חיובי, אחרי שהיה שלילי ${before}.`;
  },
  cashAgainstDebt: { more: 'לחברה יש יותר מזומן מחוב.', less: 'לחברה יש יותר חוב ממזומן.', even: 'המזומן והחוב של החברה כמעט שווים.' },
  inventoryAgainstRevenue: {
    faster: 'המלאי גדל מהר יותר מההכנסות.', slower: 'המלאי גדל לאט יותר מההכנסות.', same: 'המלאי וההכנסות גדלים בקצב דומה.',
  },
  streak: (_metric, grew) => hebrewStreak(grew),
  possibleSplit: 'הייתה לאחרונה קפיצה של יותר מ-40%, וייתכן שמקורה בפיצול מניות שהנתונים כאן לא הותאמו אליו. לכן אין כאן תיאור של השינוי.',
  pace: {
    faster: 'קצב הצמיחה עולה.',
    slower: 'קצב הצמיחה יורד.',
    steady: 'קצב הצמיחה כמעט לא השתנה.',
    declineEasing: 'הירידה מתמתנת.',
    declineSteeper: 'הירידה מחריפה.',
    declineSteady: 'קצב הירידה כמעט לא השתנה.',
    growingAgain: 'ההכנסות חזרו לגדול.',
    startedToShrink: 'ההכנסות התחילו לרדת.',
  },
  headings: {
    definition: 'מה זה', calculation: 'איך מחשבים', whyItMatters: 'למה זה חשוב', watchFor: 'למה לשים לב',
  },
};

export const PHRASES: Record<Lang, Phrases> = { en, he };
