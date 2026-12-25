import type { CompanyPageData, NextReport, Notice, SourceId, StockPrice, ViewData } from '@/src/contract/types';
import { buildTables } from '@/src/metrics/derive';
import { detectFiscalYearEndMonth, isOutdated } from '@/src/metrics/periods';
import { adjustFactsForSplits, flagPossibleSplits } from '@/src/metrics/splits';
import { buildView } from '@/src/metrics/view';
import type { BaseMetricId, MetricId } from '@/src/contract/ids';
import type { RawFact } from '@/src/sources/types';
import { applyHistoryStart, type CompanyOverride } from '@/src/store/overrides';
import { companyTypeFromSic, isFinancialCompany } from './companyType';

export interface AssembleInput {
  ticker: string; name: string; cik: string; sic?: string;
  secFacts: RawFact[];
  foreignQuarterFacts: RawFact[];
  foreignSource: SourceId | null;
  quote: StockPrice | null;
  nextReport: NextReport | null;
  override: CompanyOverride;
  now: Date;
  staleNotice?: string;
  /** Why the price says nothing about the value of the company, shown on the valuation card instead of multiples. */
  noMultiples?: string;
  /** What would bring quarterly figures, added to the notice that there are none. */
  quarterlyHint?: string;
}

const NO_FIGURES = 'The SEC has no financial statements for this symbol. It may be a fund, or a company that listed recently.';
const NO_QUARTERS = 'Quarterly data is not available for this company because it reports to the SEC only once a year.';
const OTHER_CURRENCY = 'Quarterly data is hidden because it is in another currency than the annual reports.';
const NO_EPS = 'Quarterly EPS is empty because Alpha Vantage, the source of these quarters, does not include it in its statements. '
  + 'The annual view has EPS from the SEC. Quarterly share counts are shares outstanding, not diluted shares.';
// Customers' money runs through the cash, debt and cash flow of these companies, and they have no cost of revenue like others.
const NOT_FOR_FINANCIALS: readonly BaseMetricId[] = ['costOfRevenue', 'grossProfit', 'operatingIncome', 'operatingCashFlow', 'capex',
  'cash', 'shortTermInvestments', 'totalDebt', 'inventory'];
const FINANCIAL_COMPANY = 'This is a financial company, so only the figures that fit one are shown. Gross and operating margin, free cash flow, '
  + 'and cash against debt are left out, because interest and customer money are part of its business.';
const NO_SUCH_MARGINS = 'Gross and operating margin do not fit a financial company.';
const NOT_SHOWN = 'Not shown for a financial company.';
const FINANCIAL_GAPS: Partial<Record<MetricId, string>> = {
  grossMargin: NO_SUCH_MARGINS, operatingMargin: NO_SUCH_MARGINS,
  freeCashFlow: NOT_SHOWN, fcfMargin: NOT_SHOWN, capex: NOT_SHOWN, capexPctRevenue: NOT_SHOWN,
  cashAndInvestments: NOT_SHOWN, totalDebt: NOT_SHOWN, inventory: NOT_SHOWN, inventoryGrowthYoY: NOT_SHOWN,
};
const POSSIBLE_SPLIT = 'Some share figures may not be adjusted for a stock split.';

const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

/** Companies outside the US file 20-F or 40-F once a year instead of 10-K and 10-Q. */
export const isForeignFiler = (secFacts: RawFact[]) => secFacts.length > 0 && !secFacts.some((f) => /^10-[KQ]/.test(f.form));

const latestRevenueCurrency = (facts: RawFact[]) => facts
  .filter((f) => f.metric === 'revenue')
  .reduce<RawFact | null>((latest, f) => (latest && latest.end >= f.end ? latest : f), null)?.currency
  ?? facts.find((f) => f.currency !== null)?.currency ?? null;

const hasPossibleSplit = (view: ViewData) =>
  view.cards.some((c) => c.series.some((s) => s.points.some((p) => p.flags?.includes('possibleSplit'))));

function annualLabel(secFacts: RawFact[], isForeign: boolean): string {
  if (!isForeign) return 'SEC filings (10-Q, 10-K)';
  return `SEC filings (${secFacts.some((f) => f.form.startsWith('40-F')) ? '40-F' : '20-F'})`;
}

export function assemblePage(input: AssembleInput): CompanyPageData {
  const { override, quote } = input;
  const isForeign = isForeignFiler(input.secFacts);
  const currency = latestRevenueCurrency(input.secFacts) ?? 'USD';

  const isFinancial = isFinancialCompany(input.sic, input.secFacts);
  const prepare = (facts: RawFact[]) => adjustFactsForSplits(applyHistoryStart(facts, override.historyStart), override.splits ?? [])
    .filter((fact) => !isFinancial || !NOT_FOR_FINANCIALS.includes(fact.metric));
  const month = detectFiscalYearEndMonth(input.secFacts);
  const sec = buildTables(prepare(input.secFacts), month);
  // A page has one currency, so quarters in another one cannot stand next to the annual figures.
  const foreignQuarters = input.foreignQuarterFacts.filter((f) => f.currency === null || f.currency === currency);
  const quarterly = flagPossibleSplits(isForeign ? buildTables(prepare(foreignQuarters), month).quarterly : sec.quarterly);
  const annual = flagPossibleSplits(sec.annual);

  const secLabel = annualLabel(input.secFacts, isForeign);
  const foreignLabel = input.foreignSource === 'manual' ? 'Company results releases (6-K)' : 'Alpha Vantage';
  const hasForeignQuarters = isForeign && quarterly.periods.length > 0;
  const opts = { price: input.noMultiples ? null : quote?.value ?? null, currency, priceNote: input.noMultiples, notProvided: isFinancial ? FINANCIAL_GAPS : {} };
  const isAlphaVantage = hasForeignQuarters && input.foreignSource === 'alphavantage';
  const quarterlyView = buildView(quarterly, false, { ...opts,
    notProvided: { ...opts.notProvided, ...(isAlphaVantage && { epsDiluted: 'Alpha Vantage does not provide EPS.' }) },
    sourceLabel: hasForeignQuarters ? foreignLabel : secLabel });
  const annualView = buildView(annual, true, { ...opts, sourceLabel: secLabel, quarterly });

  const notices: Notice[] = [];
  const info = (text: string) => notices.push({ level: 'info', text });
  if (input.staleNotice) notices.push({ level: 'warn', text: input.staleNotice });
  if (override.historyNote) info(override.historyNote);
  for (const note of override.notes ?? []) info(note);
  if (input.secFacts.length === 0) info(NO_FIGURES);
  if (isFinancial) info(FINANCIAL_COMPANY);
  if (isForeign && !hasForeignQuarters) info(input.foreignQuarterFacts.length > 0 ? OTHER_CURRENCY : [NO_QUARTERS, input.quarterlyHint].filter(Boolean).join(' '));
  if (isAlphaVantage) info(NO_EPS);
  const latest = quarterly.periods.at(-1) ?? annual.periods.at(-1);
  if (latest && isOutdated(latest, input.now)) {
    notices.push({ level: 'warn', text: `The latest figures available for this company are for the period that ended on ${DATE.format(new Date(latest.end))}. It may have published newer reports.` });
  }
  if (hasPossibleSplit(quarterlyView) || hasPossibleSplit(annualView)) notices.push({ level: 'warn', text: POSSIBLE_SPLIT });

  return {
    company: {
      ticker: input.ticker, name: input.name, cik: input.cik, currency,
      companyType: override.companyType ?? companyTypeFromSic(input.sic),
      fiscalYearEndMonth: month, isForeignFiler: isForeign, ...(isFinancial && { isFinancial }),
    },
    price: quote,
    nextReport: input.nextReport,
    quarterly: quarterlyView,
    annual: annualView,
    notices,
    fetchedAt: input.now.toISOString(),
  };
}
