import type { BaseMetricId } from '@/src/contract/ids';

/**
 * The SEC concept names of each metric, best first: for one period, the first concept that has a value
 * is used. Taxonomy `us-gaap` unless prefixed. Total debt is a sum of several concepts, see DEBT.
 */
export const SEC_CONCEPTS: Record<BaseMetricId, string[]> = {
  // Banks, brokers and lenders give their total as revenue net of interest expense. Their revenue from contracts is only the fees.
  revenue: ['RevenuesNetOfInterestExpense', 'Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet',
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
    'LongTermNotesPayable', 'LongTermDebtAndCapitalLeaseObligations', 'NotesPayableCurrent', 'DebtCurrent',
    'DebtLongtermAndShorttermCombinedAmount'],
  inventory: ['InventoryNet', 'ifrs-full:Inventories'],
  // The revenue of signed contracts that is still to come. Only companies with long contracts report it.
  backlog: ['RevenueRemainingPerformanceObligation'],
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
  const withLeases = get('LongTermDebtAndCapitalLeaseObligations');
  const allCurrent = get('DebtCurrent'); // includes all short-term borrowing
  if (noncurrent !== null && current !== null) {
    longTerm = noncurrent + current;
  } else if (noncurrent === null && withLeases !== null && allCurrent !== null) {
    // The two lines of the balance sheet (MU). Its LongTermDebt is a note that some quarters lack.
    return withLeases + allCurrent;
  } else if (total !== null) {
    longTerm = Math.max(total, noncurrent ?? 0, current ?? 0);
  } else {
    longTerm = noncurrent;
  }

  if (!longTerm || (noncurrent !== null && current === null && total === null)) {
    // Nothing, zero or only a part: companies whose debt is notes use other concepts (SNOW, NET, ORCL, SMCI).
    const convertible = first(get, ['ConvertibleDebtNoncurrent', 'ConvertibleLongTermNotesPayable']);
    const notes = noncurrent || (convertible ?? first(get, ['LongTermNotesAndLoans', 'LongTermNotesPayable',
      'LongTermDebtAndCapitalLeaseObligations']) ?? noncurrent);
    currentPart = current || (first(get, ['ConvertibleDebtCurrent', 'NotesPayableCurrent']) ?? current);
    if (notes !== null) {
      if (currentPart === null && allCurrent !== null) return notes + allCurrent;
      longTerm = notes + (currentPart ?? 0);
    }

    const combined = get('DebtLongtermAndShorttermCombinedAmount');
    if (combined !== null) {
      // Normally the total. SMCI uses it for its loans, next to larger convertible notes.
      const isSeparate = convertible !== null && combined < convertible;
      longTerm = isSeparate ? (longTerm ?? 0) + combined : Math.max(longTerm ?? 0, combined);
    }
  }

  // The current part alone says nothing about the rest (GOOGL, September 2024).
  if (longTerm === null && (currentPart || allCurrent)) return null;

  const borrowings = get('ShortTermBorrowings');
  const paper = get('CommercialPaper');
  if (borrowings === null && paper === null) return longTerm;
  const shortTerm = Math.max(borrowings ?? 0, paper ?? 0); // borrowings include commercial paper
  if (longTerm === null && shortTerm === 0) return null; // says nothing about long-term debt
  // AMD reports the current part of its long-term debt a second time as short-term borrowings.
  const isSameDebt = currentPart !== null && Math.abs(shortTerm - currentPart) <= 0.01 * currentPart;
  return (longTerm ?? 0) + (isSameDebt ? 0 : shortTerm);
}
