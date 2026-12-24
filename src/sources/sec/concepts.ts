import type { BaseMetricId } from '@/src/contract/ids';

/**
 * The SEC concept names of each metric, best first: for one period, the first concept that has a value
 * is used. Taxonomy `us-gaap` unless prefixed. Total debt is a sum of several concepts, see DEBT.
 */
export const SEC_CONCEPTS: Record<BaseMetricId, string[]> = {
  revenue: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet',
    'RevenueFromContractWithCustomerIncludingAssessedTax', 'ifrs-full:Revenue'],
  costOfRevenue: ['CostOfRevenue', 'CostOfGoodsAndServicesSold', 'CostOfGoodsSold', 'ifrs-full:CostOfSales'],
  grossProfit: ['GrossProfit', 'ifrs-full:GrossProfit'],
  operatingIncome: ['OperatingIncomeLoss', 'ifrs-full:ProfitLossFromOperatingActivities'],
  netIncome: ['NetIncomeLoss', 'ProfitLoss', 'ifrs-full:ProfitLoss'],
  epsDiluted: ['EarningsPerShareDiluted', 'EarningsPerShareBasicAndDiluted', 'ifrs-full:DilutedEarningsLossPerShare'],
  sharesDiluted: ['WeightedAverageNumberOfDilutedSharesOutstanding',
    'WeightedAverageNumberOfShareOutstandingBasicAndDiluted', 'ifrs-full:AdjustedWeightedAverageShares'],
  operatingCashFlow: ['NetCashProvidedByUsedInOperatingActivities',
    'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations', 'ifrs-full:CashFlowsFromUsedInOperatingActivities'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets',
    'PaymentsToAcquirePropertyPlantAndEquipmentAndIntangibleAssets',
    'ifrs-full:PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities'],
  rnd: ['ResearchAndDevelopmentExpense', 'ifrs-full:ResearchAndDevelopmentExpense'],
  sbc: ['ShareBasedCompensation', 'AllocatedShareBasedCompensationExpense'],
  cash: ['CashAndCashEquivalentsAtCarryingValue', 'ifrs-full:CashAndCashEquivalents'],
  // NVDA moved from the first to the last of these after October 2025.
  shortTermInvestments: ['MarketableSecuritiesCurrent', 'ShortTermInvestments',
    'AvailableForSaleSecuritiesDebtSecuritiesCurrent', 'DebtSecuritiesCurrent'],
  totalDebt: ['LongTermDebt', 'LongTermDebtNoncurrent', 'LongTermDebtCurrent', 'ShortTermBorrowings', 'CommercialPaper',
    'ConvertibleDebtNoncurrent', 'ConvertibleDebtCurrent', 'ConvertibleLongTermNotesPayable', 'LongTermNotesAndLoans',
    'LongTermNotesPayable', 'LongTermDebtAndCapitalLeaseObligations', 'NotesPayableCurrent', 'DebtCurrent'],
  inventory: ['InventoryNet', 'ifrs-full:Inventories'],
};

/**
 * Preferred for companies that report to the SEC only once a year. Their quarters come from results releases,
 * which give continuing operations, so an annual total that includes a sold business (NBIS) would not match them.
 */
export const CONTINUING_CONCEPTS: Partial<Record<BaseMetricId, string>> = {
  netIncome: 'IncomeLossFromContinuingOperations',
  epsDiluted: 'IncomeLossFromContinuingOperationsPerDilutedShare',
  operatingCashFlow: 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations',
};

/** Value of a debt concept on one date, or null when the company did not report it. */
type DebtLookup = (concept: string) => number | null;

const first = (get: DebtLookup, concepts: string[]) =>
  concepts.map(get).find((v) => v !== null) ?? null;

/** Total debt on one date. The same debt is often reported under several concepts, so not everything is added. */
export function totalDebt(get: DebtLookup): number | null {
  const noncurrent = get('LongTermDebtNoncurrent');
  const current = get('LongTermDebtCurrent');
  const total = get('LongTermDebt');

  let longTerm: number | null;
  let currentPart = current;
  if (noncurrent !== null && current !== null) {
    longTerm = noncurrent + current;
  } else if (total !== null) {
    longTerm = Math.max(total, noncurrent ?? 0, current ?? 0);
  } else {
    // Companies whose long-term debt is only notes use narrower concepts (SNOW, NET, ORCL, SMCI).
    const notes = noncurrent ?? first(get, ['ConvertibleDebtNoncurrent', 'ConvertibleLongTermNotesPayable',
      'LongTermNotesAndLoans', 'LongTermNotesPayable', 'LongTermDebtAndCapitalLeaseObligations']);
    currentPart = current ?? first(get, ['ConvertibleDebtCurrent', 'NotesPayableCurrent']);
    if (currentPart === null) {
      // DebtCurrent already includes all short-term borrowing.
      const allCurrent = get('DebtCurrent');
      if (allCurrent !== null) return (notes ?? 0) + allCurrent;
    }
    longTerm = notes === null && currentPart === null ? null : (notes ?? 0) + (currentPart ?? 0);
  }

  const borrowings = get('ShortTermBorrowings');
  const paper = get('CommercialPaper');
  if (borrowings === null && paper === null) return longTerm;
  const shortTerm = Math.max(borrowings ?? 0, paper ?? 0); // borrowings include commercial paper
  if (longTerm === null && shortTerm === 0) return null; // says nothing about long-term debt
  // AMD reports the current part of its long-term debt a second time as short-term borrowings.
  const isSameDebt = currentPart !== null && Math.abs(shortTerm - currentPart) <= 0.01 * currentPart;
  return (longTerm ?? 0) + (isSameDebt ? 0 : shortTerm);
}
