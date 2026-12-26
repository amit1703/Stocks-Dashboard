import { CARD_DEFS, METRIC_LABELS, type CardId, type MetricId } from '@/src/contract/ids';
import type { Lang } from './lang';

const METRICS_HE: Record<MetricId, string> = {
  revenue: 'הכנסות',
  costOfRevenue: 'עלות ההכנסות',
  grossProfit: 'רווח גולמי',
  operatingIncome: 'רווח תפעולי',
  netIncome: 'רווח נקי',
  epsDiluted: 'רווח מדולל למניה',
  sharesDiluted: 'מספר מניות מדולל',
  operatingCashFlow: 'תזרים מפעילות שוטפת',
  capex: 'השקעות הוניות',
  rnd: 'מחקר ופיתוח',
  sbc: 'תגמול מבוסס מניות',
  cash: 'מזומן',
  shortTermInvestments: 'השקעות לטווח קצר',
  totalDebt: 'סך החוב',
  inventory: 'מלאי',
  backlog: 'צבר הזמנות',
  freeCashFlow: 'תזרים חופשי',
  revenueGrowthYoY: 'צמיחת הכנסות שנתית',
  revenueGrowthQoQ: 'צמיחת הכנסות רבעונית',
  grossMargin: 'שולי רווח גולמי',
  operatingMargin: 'שולי רווח תפעולי',
  netMargin: 'שולי רווח נקי',
  fcfMargin: 'תזרים חופשי כאחוז מההכנסות',
  capexPctRevenue: 'השקעות הוניות כאחוז מההכנסות',
  rndPctRevenue: 'מחקר ופיתוח כאחוז מההכנסות',
  sbcPctRevenue: 'תגמול במניות כאחוז מההכנסות',
  cashAndInvestments: 'מזומן והשקעות לטווח קצר',
  inventoryGrowthYoY: 'גידול שנתי במלאי',
  pe: 'מכפיל רווח',
  ps: 'מכפיל מכירות',
  pfcf: 'מכפיל תזרים חופשי',
};

const CARDS_HE: Record<CardId, string> = {
  revenue: 'הכנסות',
  revenueGrowth: 'צמיחת הכנסות',
  margins: 'שולי רווח',
  earnings: 'רווח נקי ורווח למניה',
  freeCashFlow: 'תזרים מזומנים חופשי',
  capex: 'השקעות הוניות',
  rnd: 'מחקר ופיתוח',
  sbc: 'תגמול מבוסס מניות',
  cashDebt: 'מזומן מול חוב',
  shares: 'מספר המניות',
  inventory: 'מלאי',
  backlog: 'צבר הזמנות',
  valuation: 'מכפילי שווי',
};

const MONTHS_HE: Record<string, string> = {
  Jan: 'ינואר', Feb: 'פברואר', Mar: 'מרץ', Apr: 'אפריל', May: 'מאי', Jun: 'יוני',
  Jul: 'יולי', Aug: 'אוגוסט', Sep: 'ספטמבר', Oct: 'אוקטובר', Nov: 'נובמבר', Dec: 'דצמבר',
};

export const metricLabel = (id: MetricId, lang: Lang): string => (lang === 'he' ? METRICS_HE[id] : METRIC_LABELS[id]);

export const cardTitle = (id: CardId, lang: Lang): string => (lang === 'he' ? CARDS_HE[id] : CARD_DEFS[id].title);

/** Period.calendarLabel, which the page data holds in English: 'Aug–Oct 2026'. */
export const calendarLabel = (label: string, lang: Lang): string =>
  lang === 'he' ? label.replace(/[A-Z][a-z]{2}/g, (month) => MONTHS_HE[month] ?? month) : label;

/** Period.label, 'Q3 FY27' or 'FY26', the way it stands beside a figure. */
export const periodLabel = (label: string, lang: Lang): string => (lang === 'he'
  ? label.replace(/Q(\d) FY(\d\d)/g, 'רבעון $1, 20$2').replace(/FY(\d\d)/g, '20$1')
  : label);

/** A day in this year: 'Dec 23'. */
export function formatDay(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
}

/** Today where the reader is: 'Friday, December 25'. */
export const formatToday = (now: Date, lang: Lang): string =>
  new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(now);

export function formatDate(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-US', {
    dateStyle: lang === 'he' ? 'long' : 'medium', timeZone: 'UTC',
  }).format(new Date(iso));
}
