import NBIS from '@/fixtures/sec/NBIS.json';
import NVDA from '@/fixtures/sec/NVDA.json';
import AMD from '@/fixtures/sec/AMD.json';
import SNOW from '@/fixtures/sec/SNOW.json';
import TSM from '@/fixtures/sec/TSM.json';
import type { BaseMetricId } from '@/src/contract/ids';
import type { RawFact } from '@/src/sources/types';
import { parseCompanyFacts } from './parse';

const nvda = parseCompanyFacts(NVDA);
const nbis = parseCompanyFacts(NBIS);
const flow = (facts: RawFact[], metric: BaseMetricId, start: string, end: string) =>
  facts.find((f) => f.metric === metric && f.start === start && f.end === end)?.value;
const at = (facts: RawFact[], metric: BaseMetricId, end: string) =>
  facts.find((f) => f.metric === metric && f.start === null && f.end === end)?.value;

interface TestFact { start?: string; end: string; val: number; filed: string; form?: string }
/** A companyfacts file with the given us-gaap concepts, in dollars unless the key names another unit. */
function company(concepts: Record<string, TestFact[] | Record<string, TestFact[]>>): unknown {
  const facts = Object.fromEntries(Object.entries(concepts).map(([name, value]) => [
    name, { label: name, units: Array.isArray(value) ? { USD: value } : value }]));
  return { cik: 1, entityName: 'Test', facts: { 'us-gaap': facts } };
}
const point = (end: string, val: number): TestFact => ({ end, val, filed: '2026-02-01', form: '10-K' });

describe('recorded filings', () => {
  test('NVDA revenue is continuous across a renamed concept', () => {
    expect(flow(nvda, 'revenue', '2026-07-27', '2026-10-25')).toBe(115_844_000_000); // single quarter
    expect(flow(nvda, 'revenue', '2026-01-26', '2026-10-25')).toBe(293_681_000_000); // nine months, as reported
    expect(flow(nvda, 'revenue', '2025-01-27', '2026-01-25')).toBe(215_938_000_000); // fiscal year
    expect(flow(nvda, 'revenue', '2021-02-01', '2022-01-30')).toBe(26_914_000_000); // older concept name
  });

  test.each([['NVDA', nvda], ['NBIS', nbis], ['TSM', parseCompanyFacts(TSM)]])(
    '%s has one fact per metric and period, in one currency', (_ticker, facts) => {
      const keys = facts.map((f) => `${f.metric}|${f.start}|${f.end}`);
      expect(new Set(keys).size).toBe(keys.length);
      expect(new Set(facts.map((f) => f.currency).filter((c) => c !== null)).size).toBe(1);
      expect(facts.every((f) => f.source === 'sec' && (f.currency === null) === (f.metric === 'sharesDiluted'))).toBe(true);
    });

  test('capex is positive', () => {
    expect(nvda.filter((f) => f.metric === 'capex').length).toBeGreaterThan(0);
    expect(nvda.filter((f) => f.metric === 'capex').every((f) => f.value >= 0)).toBe(true);
  });

  test('NBIS uses dollars, and TSM the currency it reports in rather than its dollar translation', () => {
    expect(nbis.find((f) => f.metric === 'revenue' && f.end === '2025-12-31'))
      .toMatchObject({ value: 529_800_000, currency: 'USD', form: '20-F' });
    expect(nbis.some((f) => f.currency === 'RUB')).toBe(false);
    expect(parseCompanyFacts(TSM).find((f) => f.metric === 'revenue' && f.end === '2024-12-31'))
      .toMatchObject({ value: 2_894_307_700_000, currency: 'TWD' });
  });

  test('short-term investments continue after NVDA changed the concept', () => {
    expect(at(nvda, 'shortTermInvestments', '2025-10-26')).toBe(49_122_000_000);
    expect(at(nvda, 'shortTermInvestments', '2026-10-25')).toBe(24_423_000_000);
  });

  test('total debt', () => {
    expect(at(nvda, 'totalDebt', '2026-07-26')).toBe(33_366_000_000); // 32,366 long-term + 1,000 current
    expect(at(parseCompanyFacts(SNOW), 'totalDebt', '2026-10-31')).toBe(6_271_272_000); // convertible notes only
    const amd = parseCompanyFacts(AMD);
    expect(at(amd, 'totalDebt', '2025-12-27')).toBe(3_222_000_000); // the same 874 is under two concepts
    expect(at(amd, 'totalDebt', '2025-03-29')).toBe(4_164_000_000); // 3,217 long-term + 947 commercial paper
  });
});

describe('choosing between facts', () => {
  test('the latest filing wins, and the largest value within one filing', () => {
    const year = { start: '2025-01-01', end: '2025-12-31' };
    const facts = parseCompanyFacts(company({ Revenues: [
      { ...year, val: 90, filed: '2027-02-01' }, { ...year, val: 95, filed: '2027-02-01' },
      { ...year, val: 100, filed: '2026-02-01' },
    ] }));
    expect(facts.map((f) => f.value)).toEqual([95]);
  });

  test('total revenue is preferred to revenue from contracts, which can leave out leasing', () => {
    const q = { start: '2025-01-01', end: '2025-03-31', filed: '2025-05-01' };
    const facts = parseCompanyFacts(company({
      RevenueFromContractWithCustomerExcludingAssessedTax: [{ ...q, val: 80 }], Revenues: [{ ...q, val: 100 }] }));
    expect(facts.map((f) => f.value)).toEqual([100]);
  });

  test('a second concept does not fill a quarter that the first one gives by subtraction', () => {
    const filed = '2025-08-01';
    const facts = parseCompanyFacts(company({
      ShareBasedCompensation: [
        { start: '2025-01-01', end: '2025-03-31', val: 10, filed }, { start: '2025-01-01', end: '2025-06-30', val: 22, filed }],
      AllocatedShareBasedCompensationExpense: [
        { start: '2024-10-01', end: '2024-12-31', val: 9, filed }, { start: '2025-04-01', end: '2025-06-30', val: 11, filed }],
    }));
    expect(facts.map((f) => f.value).sort((a, b) => a - b)).toEqual([9, 10, 22]);
  });

  test('per-share figures of a company that reports basic and diluted together', () => {
    const q = { start: '2025-01-01', end: '2025-03-31', filed: '2025-05-01' };
    const facts = parseCompanyFacts(company({
      Revenues: [{ ...q, val: 5 }],
      EarningsPerShareBasicAndDiluted: { 'USD/shares': [{ ...q, val: -0.5 }] },
      WeightedAverageNumberOfShareOutstandingBasicAndDiluted: { shares: [{ ...q, val: 1000 }] } }));
    expect(facts.slice(1)).toEqual([
      expect.objectContaining({ metric: 'epsDiluted', value: -0.5, currency: 'USD' }),
      expect.objectContaining({ metric: 'sharesDiluted', value: 1000, currency: null })]);
  });

  describe('discontinued operations', () => {
    const year = { start: '2025-01-01', end: '2025-12-31', filed: '2026-04-30' };
    const filing = (form: string) => company({
      Revenues: [{ ...year, form, val: 530 }],
      NetIncomeLoss: [{ ...year, form, val: 82 }, { ...year, start: '2024-01-01', end: '2024-12-31', form, val: -641 }],
      IncomeLossFromContinuingOperations: [{ ...year, form, val: 10 }],
      EarningsPerShareDiluted: { 'USD/shares': [{ ...year, form, val: 0.33 }] },
      IncomeLossFromContinuingOperationsPerDilutedShare: { 'USD/shares': [{ ...year, form, val: 0.04 }] },
      NetCashProvidedByUsedInOperatingActivities: [{ ...year, form, val: 385 }],
      NetCashProvidedByUsedInOperatingActivitiesContinuingOperations: [{ ...year, form, val: 402 }],
    });
    const values = (form: string) => parseCompanyFacts(filing(form)).map((f) => [f.metric, f.value]);

    test('a foreign filer uses continuing operations where given, as its quarterly releases do', () => {
      expect(values('20-F')).toEqual([['revenue', 530], ['netIncome', 10], ['netIncome', -641], ['epsDiluted', 0.04], ['operatingCashFlow', 402]]);
      expect(flow(nbis, 'operatingCashFlow', '2025-01-01', '2025-12-31')).toBe(401_900_000);
    });

    test('a US filer uses the reported totals', () => {
      expect(values('10-K')).toEqual([['revenue', 530], ['netIncome', 82], ['netIncome', -641], ['epsDiluted', 0.33], ['operatingCashFlow', 385]]);
    });
  });

  test.each([
    ['notes payable (Oracle)', { LongTermNotesAndLoans: 120, NotesPayableCurrent: 10 }, 130],
    ['current debt as one line (Micron)', { LongTermDebtAndCapitalLeaseObligations: 40, DebtCurrent: 4 }, 44],
    ['total long-term debt with total current debt (Tesla)', { LongTermDebt: 80, DebtCurrent: 13 }, 80],
    ['commercial paper that is also in short-term borrowings', { LongTermDebt: 50, ShortTermBorrowings: 21, CommercialPaper: 20 }, 71],
    ['a total that leaves out the current part (Nebius)', { LongTermDebt: 41, LongTermDebtNoncurrent: 41, LongTermDebtCurrent: 2 }, 43],
  ])('total debt: %s', (_name, concepts, expected) => {
    const facts = parseCompanyFacts(company(Object.fromEntries(
      Object.entries(concepts).map(([name, val]) => [name, [point('2025-12-31', val)]]))));
    expect(facts).toEqual([expect.objectContaining({ metric: 'totalDebt', start: null, value: expected })]);
  });

  test('no commercial paper, with nothing said about other debt, is not zero debt (Oracle)', () => {
    expect(parseCompanyFacts(company({ CommercialPaper: [point('2022-05-31', 0)] }))).toEqual([]);
  });

  test('no figures', () => {
    expect(parseCompanyFacts({ cik: 1, entityName: 'Fund', facts: {} })).toEqual([]);
    expect(parseCompanyFacts({})).toEqual([]);
  });
});
