import NBIS from '@/fixtures/sec/NBIS.json';
import NVDA from '@/fixtures/sec/NVDA.json';
import AMD from '@/fixtures/sec/AMD.json';
import SNOW from '@/fixtures/sec/SNOW.json';
import TSM from '@/fixtures/sec/TSM.json';
import type { BaseMetricId } from '@/src/contract/ids';
import type { RawFact } from '@/src/sources/types';
import { adjustFactsForSplits } from '@/src/metrics/splits';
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
    name, { label: name, units: Object.fromEntries(Object.entries(Array.isArray(value) ? { USD: value } : value)
      .map(([unit, list]) => [unit, list.map((f) => ({ form: '10-Q', ...f }))])) }]));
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

  test('the total revenue of a lender is net of interest expense, and its contracts are only fees (SoFi)', () => {
    const q = { start: '2026-07-01', end: '2026-09-30', filed: '2026-11-05' };
    const facts = parseCompanyFacts(company({
      RevenueFromContractWithCustomerExcludingAssessedTax: [{ ...q, val: 163 }], RevenuesNetOfInterestExpense: [{ ...q, val: 1385 }] }));
    expect(facts.map((f) => f.value)).toEqual([1385]);
  });

  test('a second concept does not fill a quarter that the first one gives by subtraction', () => {
    const filed = '2025-08-01';
    const facts = parseCompanyFacts(company({
      ShareBasedCompensation: [
        { start: '2025-01-01', end: '2025-03-31', val: 10, filed }, { start: '2025-01-01', end: '2025-06-30', val: 22, filed }],
      AllocatedShareBasedCompensationExpense: [
        { start: '2024-10-01', end: '2024-12-31', val: 9, filed }, { start: '2025-04-01', end: '2025-06-30', val: 11, filed }],
    }));
    expect(facts.map((f) => f.value).sort((a, b) => a - b)).toEqual([9, 10, 12, 22]); // 12 = 22 - 10, not 11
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

  test('a figure for the year that is dated as its last quarter is ignored (Oracle 2022)', () => {
    const filed = '2022-06-21';
    const facts = parseCompanyFacts(company({
      Revenues: [{ start: '2022-03-01', end: '2022-05-31', val: 42440, filed }],
      RevenueFromContractWithCustomerExcludingAssessedTax: [{ start: '2021-06-01', end: '2022-02-28', val: 30600, filed: '2022-03-11' },
        { start: '2021-06-01', end: '2022-05-31', val: 42440, filed }] }));
    expect(flow(facts, 'revenue', '2022-03-01', '2022-05-31')).toBe(11840);
  });

  test('the current part of long-term debt alone is not total debt (Alphabet, September 2024)', () => {
    expect(parseCompanyFacts(company({ LongTermDebtCurrent: [point('2024-09-30', 999)], CommercialPaper: [point('2024-09-30', 0)] }))).toEqual([]);
  });

  test('a proxy statement does not replace the annual report', () => {
    const year = { start: '2025-01-01', end: '2025-12-31' };
    const facts = parseCompanyFacts(company({ NetIncomeLoss: [
      { ...year, val: 3794, filed: '2026-01-29', form: '10-K' }, { ...year, val: 3855, filed: '2026-04-30', form: 'DEF 14A' }],
    Revenues: [{ ...year, val: 1, filed: '2026-01-29', form: '10-K' }] }));
    expect(flow(facts, 'netIncome', '2025-01-01', '2025-12-31')).toBe(3794);
  });

  describe('quarters by subtraction use totals of the same time', () => {
    const start = '2025-02-01';
    const nine = { start, end: '2025-10-31' };
    const year = { start, end: '2026-01-31' };
    const fourth = (list: TestFact[]) =>
      parseCompanyFacts(company({ Revenues: [{ ...year, val: 1, filed: '2026-03-05' }], OperatingIncomeLoss: list }))
        .find((f) => f.metric === 'operatingIncome' && f.start === '2025-11-01');

    test('nine months restated after the annual report', () => {
      expect(fourth([{ ...nine, val: -307, filed: '2025-12-03' }, { ...year, val: -293, filed: '2026-03-05' },
        { ...nine, val: -286, filed: '2026-11-23' }])).toMatchObject({ value: 14, end: '2026-01-31', derived: true });
    });

    test('both restated a year later', () => {
      expect(fourth([{ ...nine, val: -307, filed: '2025-12-03' }, { ...year, val: -293, filed: '2026-03-05' },
        { ...nine, val: -286, filed: '2026-11-23' }, { ...year, val: -271, filed: '2027-03-05' }])).toMatchObject({ value: 15 });
    });

    test('the year restated once more, when nine months no longer are', () => {
      expect(fourth([{ ...nine, val: -307, filed: '2025-12-03' }, { ...year, val: -293, filed: '2026-03-05' },
        { ...year, val: -100, filed: '2028-03-05' }])).toMatchObject({ value: 14 });
    });
  });

  describe('stock splits found from restated share counts', () => {
    const q = (end: string, filed: string, val: number) => ({ start: `${end.slice(0, 5)}0${Number(end.slice(5, 7)) - 2}-01`, end, filed, val });
    const facts = parseCompanyFacts(company({
      Revenues: [q('2025-06-30', '2025-08-01', 1)],
      WeightedAverageNumberOfDilutedSharesOutstanding: { shares: [
        q('2025-06-30', '2025-08-01', 249.909), q('2025-06-30', '2026-08-01', 999.634), // 4-for-1
        q('2026-03-31', '2026-05-01', 257.9), q('2026-06-30', '2026-08-01', 1044)] },
      EarningsPerShareDiluted: { 'USD/shares': [
        q('2025-06-30', '2025-08-01', 0.4), q('2025-06-30', '2026-08-01', 0.1), q('2026-03-31', '2026-05-01', 0.44)] },
    }));
    const get = (metric: BaseMetricId, end: string) => facts.find((f) => f.metric === metric && f.end === end);

    test('figures not restated yet are put on the new basis', () => {
      expect(get('sharesDiluted', '2026-03-31')).toMatchObject({ value: 257.9 * 4, splitAdjusted: true });
      expect(get('epsDiluted', '2026-03-31')!.value).toBeCloseTo(0.11);
      expect(get('sharesDiluted', '2025-06-30')!.value).toBe(999.634);
    });

    test('they are not adjusted again by the overrides file', () => {
      expect(adjustFactsForSplits(facts, [{ date: '2026-07-01', ratio: 4 }]).map((f) => f.value)).toEqual(facts.map((f) => f.value));
    });

    test('share counts from before a restatement of an unknown ratio are marked', () => {
      const restated = parseCompanyFacts(company({ WeightedAverageNumberOfDilutedSharesOutstanding: { shares: [
        q('2025-06-30', '2025-08-01', 100_000), q('2025-06-30', '2026-08-01', 1000), // 1 for 100
        q('2026-03-31', '2026-05-01', 100_000), q('2026-06-30', '2026-08-01', 1000)] } }));
      expect(restated.filter((f) => f.unclearBasis).map((f) => f.end)).toEqual(['2026-03-31']);
      expect(facts.some((f) => f.unclearBasis)).toBe(false); // the 4-for-1 split is known
    });

    test('a corrected share count is not a split', () => {
      const corrected = parseCompanyFacts(company({ WeightedAverageNumberOfDilutedSharesOutstanding: { shares: [
        q('2025-06-30', '2025-08-01', 100), q('2025-06-30', '2026-08-01', 130), q('2025-03-31', '2025-05-01', 100)] } }));
      expect(corrected.map((f) => f.value).sort()).toEqual([100, 130]);
    });

    test('a split is also found in EPS, where share counts are not reported (Alphabet)', () => {
      const alphabet = parseCompanyFacts(company({ Revenues: [q('2021-06-30', '2021-08-01', 1)], EarningsPerShareDiluted: { 'USD/shares': [
        q('2021-03-31', '2021-04-28', 26.29), q('2021-06-30', '2021-07-28', 27.26), q('2021-06-30', '2022-07-27', 1.36),
        q('2021-09-30', '2021-10-27', 27.99), q('2021-09-30', '2022-10-26', 1.4)] } }));
      expect(alphabet.filter((f) => f.metric === 'epsDiluted').map((f) => f.value)).toEqual([expect.closeTo(1.3145), 1.36, 1.4]);
    });

    test('one restated EPS is not a split', () => {
      const restated = parseCompanyFacts(company({ Revenues: [q('2021-06-30', '2021-08-01', 1)], EarningsPerShareDiluted: { 'USD/shares': [
        q('2021-03-31', '2021-04-28', 5), q('2021-06-30', '2021-07-28', 2), q('2021-06-30', '2022-07-27', 1)] } }));
      expect(restated.filter((f) => f.metric === 'epsDiluted').map((f) => f.value)).toEqual([5, 1]);
    });

    test('NVDA: both splits, without an overrides file', () => {
      expect(flow(nvda, 'sharesDiluted', '2021-02-01', '2021-05-02')).toBe(25_280_000_000);
      expect(flow(nvda, 'epsDiluted', '2022-01-31', '2022-05-01')).toBeCloseTo(0.064);
    });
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
    ['a stray zero beside notes (Oracle 2022)', { LongTermDebt: 0, LongTermNotesAndLoans: 72, NotesPayableCurrent: 4, DebtCurrent: 4 }, 76],
    ['no debt at all', { LongTermDebt: 0 }, 0],
    ['the balance sheet before a note that leaves out leases (Micron)',
      { LongTermDebt: 28, LongTermDebtAndCapitalLeaseObligations: 47, DebtCurrent: 5 }, 52],
    ['convertible notes with separate loans (Super Micro)',
      { ConvertibleLongTermNotesPayable: 47, DebtLongtermAndShorttermCombinedAmount: 40 }, 87],
    ['a combined amount that is the total', { LongTermNotesPayable: 72, NotesPayableCurrent: 4, DebtLongtermAndShorttermCombinedAmount: 76 }, 76],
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
