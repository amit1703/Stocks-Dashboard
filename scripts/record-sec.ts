// Records SEC companyfacts for the six sample companies, trimmed to the concepts the app uses.
// Run with `npm run fixtures:sec`. Needs network access to data.sec.gov.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CIKS = { NVDA: 1045810, MSFT: 789019, AMD: 2488, SNOW: 1640147, NBIS: 1513845, TSM: 1046179 };
const EARLIEST_END = '2019-01-01';

const CONCEPTS: Record<string, string[]> = {
  'us-gaap': [
    'RevenueFromContractWithCustomerExcludingAssessedTax', 'Revenues', 'SalesRevenueNet',
    'RevenueFromContractWithCustomerIncludingAssessedTax',
    'CostOfRevenue', 'CostOfGoodsAndServicesSold', 'CostOfGoodsSold',
    'GrossProfit', 'OperatingIncomeLoss', 'NetIncomeLoss', 'ProfitLoss',
    'EarningsPerShareDiluted', 'WeightedAverageNumberOfDilutedSharesOutstanding',
    'NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations',
    'PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets',
    'PaymentsToAcquirePropertyPlantAndEquipmentAndIntangibleAssets',
    'ResearchAndDevelopmentExpense', 'ShareBasedCompensation', 'AllocatedShareBasedCompensationExpense',
    'CashAndCashEquivalentsAtCarryingValue',
    'MarketableSecuritiesCurrent', 'ShortTermInvestments', 'AvailableForSaleSecuritiesDebtSecuritiesCurrent',
    'LongTermDebt', 'LongTermDebtNoncurrent', 'LongTermDebtCurrent', 'ShortTermBorrowings', 'CommercialPaper',
    'InventoryNet',
    // Not in the plan's list, but needed: NVDA moved its short-term investments to the first one after
    // October 2025, and all of SNOW's debt is under the other two.
    'DebtSecuritiesCurrent', 'ConvertibleDebtNoncurrent', 'ConvertibleDebtCurrent',
  ],
  'ifrs-full': [
    'Revenue', 'CostOfSales', 'GrossProfit', 'ProfitLossFromOperatingActivities', 'ProfitLoss',
    'DilutedEarningsLossPerShare', 'AdjustedWeightedAverageShares', 'CashFlowsFromUsedInOperatingActivities',
    'PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities', 'ResearchAndDevelopmentExpense',
    'CashAndCashEquivalents', 'Inventories',
  ],
};

interface Fact { end: string }
interface Concept { label: string | null; units: Record<string, Fact[]> }
interface CompanyFacts { cik: number; entityName: string; facts: Record<string, Record<string, Concept>> }

function trim(json: CompanyFacts): CompanyFacts {
  const facts: CompanyFacts['facts'] = {};
  for (const [taxonomy, concepts] of Object.entries(json.facts)) {
    const wanted = CONCEPTS[taxonomy];
    if (!wanted && taxonomy !== 'dei') continue;
    for (const [name, { label, units }] of Object.entries(concepts)) {
      if (wanted && !wanted.includes(name)) continue;
      const recent = Object.entries(units)
        .map(([unit, list]) => [unit, list.filter((f) => f.end >= EARLIEST_END)] as const)
        .filter(([, list]) => list.length > 0);
      if (recent.length > 0) (facts[taxonomy] ??= {})[name] = { label, units: Object.fromEntries(recent) };
    }
  }
  return { cik: json.cik, entityName: json.entityName, facts };
}

async function main() {
  try {
    process.loadEnvFile('.env.local');
  } catch {
    // No .env.local: use the fallback contact below.
  }
  const userAgent = process.env.SEC_CONTACT || 'stocks-dashboard-dev admin@localhost';

  for (const [ticker, cik] of Object.entries(CIKS)) {
    const url = `https://data.sec.gov/api/xbrl/companyfacts/CIK${String(cik).padStart(10, '0')}.json`;
    const response = await fetch(url, { headers: { 'User-Agent': userAgent } });
    if (!response.ok) throw new Error(`${ticker}: ${url} answered ${response.status}`);
    const body = JSON.stringify(trim((await response.json()) as CompanyFacts)) + '\n';
    writeFileSync(fileURLToPath(new URL(`../fixtures/sec/${ticker}.json`, import.meta.url)), body);
    console.log(`${ticker}: ${Math.round(body.length / 1024)} KB`);
    await new Promise((resolve) => setTimeout(resolve, 200)); // the SEC allows 10 requests per second
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
