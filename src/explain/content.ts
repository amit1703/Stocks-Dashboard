import type { CardId, MetricId } from '@/src/contract/ids';
import type { CompanyType } from '@/src/contract/types';
import type { Lang } from '@/src/i18n/lang';
import backlog from '@/content/cards/backlog.json';
import capex from '@/content/cards/capex.json';
import cashDebt from '@/content/cards/cashDebt.json';
import earnings from '@/content/cards/earnings.json';
import freeCashFlow from '@/content/cards/freeCashFlow.json';
import inventory from '@/content/cards/inventory.json';
import margins from '@/content/cards/margins.json';
import revenue from '@/content/cards/revenue.json';
import revenueGrowth from '@/content/cards/revenueGrowth.json';
import rnd from '@/content/cards/rnd.json';
import sbc from '@/content/cards/sbc.json';
import shares from '@/content/cards/shares.json';
import valuation from '@/content/cards/valuation.json';
import backlogHe from '@/content/he/cards/backlog.json';
import capexHe from '@/content/he/cards/capex.json';
import cashDebtHe from '@/content/he/cards/cashDebt.json';
import earningsHe from '@/content/he/cards/earnings.json';
import freeCashFlowHe from '@/content/he/cards/freeCashFlow.json';
import inventoryHe from '@/content/he/cards/inventory.json';
import marginsHe from '@/content/he/cards/margins.json';
import revenueHe from '@/content/he/cards/revenue.json';
import revenueGrowthHe from '@/content/he/cards/revenueGrowth.json';
import rndHe from '@/content/he/cards/rnd.json';
import sbcHe from '@/content/he/cards/sbc.json';
import sharesHe from '@/content/he/cards/shares.json';
import valuationHe from '@/content/he/cards/valuation.json';

export interface CardContent {
  what: string;
  primaryMetric: MetricId;
  learnMore: { definition: string; calculation: string; whyItMatters: string; watchFor: string };
  typeNotes?: Partial<Record<CompanyType, string>>;
}

// The cast is for primaryMetric, which JSON types as string. content.test.ts checks every file.
const CONTENT = {
  revenue, revenueGrowth, margins, earnings, freeCashFlow, capex, rnd, sbc, cashDebt, shares, inventory, valuation, backlog,
} as Record<CardId, CardContent>;

// The Hebrew files hold only text; what the card describes is the same in both languages.
const HEBREW: Record<CardId, Omit<CardContent, 'primaryMetric'>> = {
  revenue: revenueHe, revenueGrowth: revenueGrowthHe, margins: marginsHe, earnings: earningsHe,
  freeCashFlow: freeCashFlowHe, capex: capexHe, rnd: rndHe, sbc: sbcHe,
  cashDebt: cashDebtHe, shares: sharesHe, inventory: inventoryHe, valuation: valuationHe, backlog: backlogHe,
};

export function loadCardContent(id: CardId, lang: Lang = 'en'): CardContent {
  return lang === 'he' ? { ...HEBREW[id], primaryMetric: CONTENT[id].primaryMetric } : CONTENT[id];
}
