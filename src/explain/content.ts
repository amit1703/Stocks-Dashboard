import type { CardId, MetricId } from '@/src/contract/ids';
import type { CompanyType } from '@/src/contract/types';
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

export interface CardContent {
  what: string;
  primaryMetric: MetricId;
  learnMore: { definition: string; calculation: string; whyItMatters: string; watchFor: string };
  typeNotes?: Partial<Record<CompanyType, string>>;
}

// The cast is for primaryMetric, which JSON types as string. content.test.ts checks every file.
const CONTENT = {
  revenue, revenueGrowth, margins, earnings, freeCashFlow, capex, rnd, sbc, cashDebt, shares, inventory, valuation,
} as Record<CardId, CardContent>;

export function loadCardContent(id: CardId): CardContent {
  return CONTENT[id];
}
