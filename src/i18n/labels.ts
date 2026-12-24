import { CARD_DEFS, METRIC_LABELS, type CardId, type MetricId } from '@/src/contract/ids';
import type { Lang } from './lang';

const METRICS_HE: Record<MetricId, string> = {
  revenue: 'הכנסות',
  costOfRevenue: 'עלות ההכנסות',
  grossProfit: 'רווח גולמי',
  operatingIncome: 'רווח תפעולי',
  netIncome: 'רווח נקי',
  epsDiluted: 'רווח מדולל למניה (EPS)',
  sharesDiluted: 'מספר מניות מדולל',
  operatingCashFlow: 'תזרים מפעילות שוטפת',
  capex: 'השקעות הוניות (Capex)',
  rnd: 'מחקר ופיתוח (R&D)',
  sbc: 'תגמול מבוסס מניות (SBC)',
  cash: 'מזומן',
  shortTermInvestments: 'השקעות לטווח קצר',
  totalDebt: 'סך החוב',
  inventory: 'מלאי',
  freeCashFlow: 'תזרים חופשי (FCF)',
  revenueGrowthYoY: 'צמיחת הכנסות שנתית (YoY)',
  revenueGrowthQoQ: 'צמיחת הכנסות רבעונית (QoQ)',
  grossMargin: 'שולי רווח גולמי',
  operatingMargin: 'שולי רווח תפעולי',
  netMargin: 'שולי רווח נקי',
  fcfMargin: 'תזרים חופשי כאחוז מההכנסות',
  capexPctRevenue: 'השקעות הוניות כאחוז מההכנסות',
  rndPctRevenue: 'מחקר ופיתוח כאחוז מההכנסות',
  sbcPctRevenue: 'תגמול במניות כאחוז מההכנסות',
  cashAndInvestments: 'מזומן והשקעות לטווח קצר',
  inventoryGrowthYoY: 'גידול שנתי במלאי (YoY)',
  pe: 'מכפיל רווח (P/E)',
  ps: 'מכפיל מכירות (P/S)',
  pfcf: 'מכפיל תזרים חופשי (P/FCF)',
};

const CARDS_HE: Record<CardId, string> = {
  revenue: 'הכנסות',
  revenueGrowth: 'צמיחת הכנסות',
  margins: 'שולי רווח',
  earnings: 'רווח נקי ורווח למניה (EPS)',
  freeCashFlow: 'תזרים מזומנים חופשי (FCF)',
  capex: 'השקעות הוניות (Capex)',
  rnd: 'מחקר ופיתוח (R&D)',
  sbc: 'תגמול מבוסס מניות (SBC)',
  cashDebt: 'מזומן מול חוב',
  shares: 'מספר המניות',
  inventory: 'מלאי',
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

/** A day in this year: 'Dec 23'. */
export function formatDay(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(iso));
}

export function formatDate(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-US', {
    dateStyle: lang === 'he' ? 'long' : 'medium', timeZone: 'UTC',
  }).format(new Date(iso));
}
