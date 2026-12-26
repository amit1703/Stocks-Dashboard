// @vitest-environment node
import { addsHoldings, compare, merge, parseHoldings, plainName, readFund } from './form13f';
import { parseForm4, personName } from './form4';
import type { FundReport, Holding } from './types';
import { byPerson, judge, type FiledTrades } from './verdict';

interface Row { code: string; date?: string; shares: number; price?: number; after: number; nature?: string; note?: string }
const value = (name: string, content: string | number, note = '') => `<${name}><value>${content}</value>${note}</${name}>`;

/** In the form of the reports on sec.gov. */
function form4(rows: Row[], { owners = [{ cik: '7', name: 'DOE JANE', relationship: '<isOfficer>1</isOfficer><officerTitle>EVP</officerTitle>' }], planned = '0', footnotes = '', derivatives = '', remarks = '' } = {}) {
  return `<?xml version="1.0"?><ownershipDocument><issuer><issuerCik>0000000042</issuerCik></issuer>
    ${owners.map(({ cik, name, relationship }) => `<reportingOwner><reportingOwnerId><rptOwnerCik>${cik}</rptOwnerCik><rptOwnerName>${name}</rptOwnerName></reportingOwnerId><reportingOwnerRelationship>${relationship}</reportingOwnerRelationship></reportingOwner>`).join('')}
    <aff10b5One>${planned}</aff10b5One><nonDerivativeTable>${rows.map(({ code, date = '2026-12-01', shares, price, after, nature = '', note }) => `<nonDerivativeTransaction>
      ${value('securityTitle', 'Common Stock')}${value('transactionDate', date)}<transactionCoding><transactionCode>${code}</transactionCode>${note ? `<footnoteId id="${note}"/>` : ''}</transactionCoding>
      <transactionAmounts>${value('transactionShares', shares)}${price ? value('transactionPricePerShare', price) : '<transactionPricePerShare><footnoteId id="F9"/></transactionPricePerShare>'}</transactionAmounts>
      <postTransactionAmounts>${value('sharesOwnedFollowingTransaction', after)}</postTransactionAmounts><ownershipNature>${value('directOrIndirectOwnership', nature ? 'I' : 'D')}${value('natureOfOwnership', nature)}</ownershipNature>
    </nonDerivativeTransaction>`).join('')}</nonDerivativeTable>${derivatives}<footnotes>${footnotes}</footnotes><remarks>${remarks}</remarks></ownershipDocument>`;
}

describe('Form 4', () => {
  test('purchases and sales on the market are trades, and what came as pay is not', () => {
    const filing = parseForm4(form4([
      { code: 'M', shares: 500, after: 1500 }, { code: 'F', shares: 100, price: 10, after: 1400 }, { code: 'S', shares: 400, price: 10, after: 1000 }, { code: 'P', shares: 5, after: 1005 },
    ], { planned: 'true' }));
    expect(filing).toEqual({
      issuerCik: '42', planned: true, after: 1005, owner: { cik: '7', name: 'Jane Doe', role: 'officer' },
      trades: [{ side: 'sell', date: '2026-12-01', shares: 400, dollars: 4000 }, { side: 'buy', date: '2026-12-01', shares: 5, dollars: null }],
    });
  });

  test('what is left is added up over accounts and options', () => {
    const derivatives = `<derivativeTable>${['10', '20'].map((price) => `<derivativeHolding>${value('securityTitle', 'Option')}${value('conversionOrExercisePrice', price)}<postTransactionAmounts>${value('sharesOwnedFollowingTransaction', 300)}</postTransactionAmounts></derivativeHolding>`).join('')}</derivativeTable>`;
    expect(parseForm4(form4([{ code: 'S', shares: 1, price: 1, after: 90 }, { code: 'S', shares: 1, price: 1, after: 80 }, { code: 'S', shares: 1, price: 1, after: 20, nature: 'By Trust' }], { derivatives })).after).toBe(700);
  });

  test.each([
    ['P', 'Purchased by the administrator of the Employee Stock Purchase Plan ("ESPP").'],
    ['S', 'Sold to satisfy tax withholding obligations on the vesting of restricted stock units.'],
  ])('a trade of code %s whose footnote says that it is a part of pay does not count', (code, text) => {
    const rows = [{ code, shares: 10, price: 5, after: 90, note: 'F1' }, { code, shares: 20, price: 5, after: 70 }];
    expect(parseForm4(form4(rows, { footnotes: `<footnote id="F1">${text}</footnote>` })).trades.map(({ shares }) => shares)).toEqual([20]);
  });

  const roleOf = (relationship: string, remarks = '') => parseForm4(form4([], { owners: [{ cik: '1', name: 'A B', relationship }], remarks })).owner.role;
  test.each([
    ['President and CEO', 'ceo'], ['Chief Executive Officer, Optum', 'officer'], ['EVP & Chief Financial Officer', 'cfo'], ['Chief Accounting Officer', 'officer'], ['CEO & Chairman of the Board', 'ceo'],
  ])('the title %s is the role %s', (title, role) => {
    expect(roleOf(`<isDirector>1</isDirector><isOfficer>true</isOfficer><officerTitle>${title.replace('&', '&amp;')}</officerTitle>`)).toBe(role);
  });
  test('the title can stand in the remarks, and an owner without an office is a holder', () => {
    expect(roleOf('<isOfficer>1</isOfficer><officerTitle>See Remarks</officerTitle>', 'Officer title: Chief Executive Officer. This Form 4 is one of two.')).toBe('ceo');
    expect(roleOf('<isTenPercentOwner>1</isTenPercentOwner>')).toBe('holder');
    expect(roleOf('<isDirector>1</isDirector>')).toBe('director');
  });

  test('of a fund and its manager on the board, the manager is named', () => {
    const owners = [{ cik: '1', name: 'BIG FUND LP', relationship: '<isTenPercentOwner>1</isTenPercentOwner>' }, { cik: '2', name: 'Roe Richard A.', relationship: '<isDirector>1</isDirector>' }];
    expect(parseForm4(form4([], { owners })).owner).toEqual({ cik: '2', name: 'Richard A. Roe', role: 'director' });
  });

  test('names', () => {
    expect(['HUANG JEN HSUN', 'STEVENS MARK A', 'BIG FUND LP', 'Stat Lauren Elaina Friedman'].map(personName)).toEqual(['Jen Hsun Huang', 'Mark A Stevens', 'BIG FUND LP', 'Stat Lauren Elaina Friedman']);
  });
  test('anything else is refused', () => { expect(() => parseForm4('<html></html>')).toThrow(); });
});

let filings = 0;
const filed = (name: string, side: 'buy' | 'sell', dollars: number | null, over: Partial<FiledTrades> & { date?: string; role?: FiledTrades['owner']['role'] } = {}): FiledTrades => {
  const { date = '2026-11-02', role = 'officer', ...rest } = over;
  return { issuerCik: '42', owner: { cik: name, name, role }, planned: false, after: 900, trades: [{ side, date, shares: 100, dollars }], url: `u${String(filings += 1).padStart(4, '0')}`, filed: date, ...rest };
};
const verdictOf = (...list: FiledTrades[]) => judge(list, true).verdict;

describe('the verdict', () => {
  test('several people who bought within a month', () => {
    const [a, b] = [filed('A', 'buy', 50_000), filed('B', 'buy', 20_000, { date: '2026-11-25', role: 'director' })];
    expect(judge([a, b, filed('C', 'sell', 5e8)], true)).toMatchObject({ verdict: 'severalBought', people: 2, dollars: 70_000, sellers: 1, trades: [{ name: 'A' }, { name: 'B' }, { name: 'C' }] });
    expect(verdictOf(a, filed('B', 'buy', 20_000, { date: '2026-08-01' }))).toBe('oneBought');
    expect(verdictOf(a, filed('A', 'buy', 20_000))).toBe('oneBought');
  });
  test('a purchase that is small, without a price or of a mere shareholder does not stand out', () => {
    expect(verdictOf(filed('A', 'buy', 5_000))).toBe('smallBuys');
    expect(verdictOf(filed('A', 'buy', null))).toBe('smallBuys');
    expect(verdictOf(filed('A', 'buy', 5e7, { role: 'holder' }))).toBe('holder');
  });
  test('a sale stands out by its part or by its size, unless it was planned', () => {
    expect(judge([filed('A', 'sell', 200_000, { after: 300 })], true)).toMatchObject({ verdict: 'largeSale', part: 0.25, planned: false });
    expect(verdictOf(filed('A', 'sell', 50_000, { after: 300 }))).toBe('smallSales');
    expect(verdictOf(filed('A', 'sell', 2e8))).toBe('largeSale');
    expect(verdictOf(filed('A', 'sell', 2e8, { planned: true, after: 0 }))).toBe('planned');
    expect(verdictOf(filed('A', 'sell', 2e5, { planned: true }), filed('B', 'sell', 2e5))).toBe('mixedSales');
  });
  test('without trades', () => {
    expect(verdictOf(filed('A', 'sell', 1, { trades: [] }))).toBe('pay');
    expect(judge([], true).verdict).toBe('quiet');
    expect(judge([], false).verdict).toBe('none');
  });
  test('the sales of one person are one line, with what is left after the last of them', () => {
    const lines = byPerson([filed('A', 'sell', 30, { date: '2026-12-01', after: 200 }), filed('A', 'sell', 20, { date: '2026-10-01', after: 300 }), filed('A', 'sell', 5, { planned: true })]);
    expect(lines).toHaveLength(2);
    expect(lines.find(({ planned }) => !planned)).toMatchObject({ days: 2, from: '2026-10-01', to: '2026-12-01', shares: 200, dollars: 50, part: 0.5 });
  });
});

const table = (rows: string) => `<ns1:informationTable xmlns:ns1="x">${rows}</ns1:informationTable>`;
const row = (name: string, cusip: string, shares: number, worth: number, more = '', type = 'SH') => `<ns1:infoTable><ns1:nameOfIssuer>${name}</ns1:nameOfIssuer><ns1:titleOfClass>COM</ns1:titleOfClass><ns1:cusip>${cusip}</ns1:cusip><ns1:value>${worth}</ns1:value><ns1:shrsOrPrnAmt><ns1:sshPrnamt>${shares}</ns1:sshPrnamt><ns1:sshPrnamtType>${type}</ns1:sshPrnamtType></ns1:shrsOrPrnAmt>${more}</ns1:infoTable>`;
const holding = (name: string, shares: number, worth: number, cusip = name): Holding => ({ cusip, name, title: 'COM', shares, value: worth });
const report = (...holdings: Holding[]): FundReport => ({ quarter: '', filed: '', url: '', holdings, options: [] });

describe('13F', () => {
  test('rows of one security are added up, options are only named, and bonds are left out', () => {
    expect(parseHoldings(table(row('ALLY FINL INC', '1', 10, 400) + row('ALLY FINL INC', '1', 5, 200) + row('APPLE INC', '2', 5, 900, '<ns1:putCall>Put</ns1:putCall>') + row('X', '3', 5, 900, '', 'PRN'))))
      .toEqual({ holdings: [holding('ALLY FINL INC', 15, 600, '1')], options: ['APPLE INC'] });
    expect(() => parseHoldings('<html></html>')).toThrow();
  });
  test('values in thousands become dollars', () => {
    expect(parseHoldings(table(row('A', '1', 1000, 200) + row('B', '2', 1000, 50))).holdings.map(({ value: worth }) => worth)).toEqual([200_000, 50_000]);
  });
  test('an amendment adds holdings or replaces them', () => {
    expect(addsHoldings('<a><amendmentType>NEW HOLDINGS</amendmentType></a>')).toBe(true);
    expect(addsHoldings('<a><amendmentType>RESTATEMENT</amendmentType></a>')).toBe(false);
    expect(merge([holding('A', 1, 10)], [holding('A', 2, 20), holding('B', 1, 5)])).toEqual([holding('A', 3, 30), holding('B', 1, 5)]);
  });

  const amount = (shares: number, price: number) => ({ shares, value: shares * price });
  test.each([
    [undefined, amount(1, 1), 'new', null], [amount(1, 1), undefined, 'sold', null], [amount(1000, 10), amount(1005, 12), 'same', 0.005],
    [amount(100, 10), amount(150, 12), 'added', 0.5], [amount(100, 10), amount(25, 9), 'reduced', -0.75],
  ] as const)('%o to %o is %s', (before, now, move, change) => {
    const result = compare(before, now);
    expect(result.move).toBe(move);
    if (change === null) expect(result.change).toBeNull(); else expect(result.change).toBeCloseTo(change);
  });
  test('a split is no purchase, and a purchase after a fall is no split', () => {
    expect(compare(amount(100, 1000), amount(1000, 110)).move).toBe('same');
    expect(compare(amount(100, 1000), amount(900, 110))).toMatchObject({ move: 'reduced', change: expect.closeTo(-0.1) });
    expect(compare(amount(1000, 1), amount(100, 11)).move).toBe('same');
    expect(compare(amount(100, 10), amount(300, 8))).toMatchObject({ move: 'added', change: 2 });
  });

  test.each([
    ['NVIDIA CORPORATION', 'NVIDIA CORP'], ['AMAZON COM INC', 'AMAZON COM INC'], ['TAIWAN SEMICONDUCTOR MFG LTD', 'TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD'],
    ['ROBINHOOD MKTS INC', 'Robinhood Markets, Inc.'], ['SPOTIFY TECHNOLOGY S A', 'Spotify Technology S.A.'], ['NEBIUS GROUP N.V.', 'Nebius Group N.V.'], ['BANK OF AMER CORP', 'BANK OF AMERICA CORP /DE/'],
  ])('%s is %s', (listed, own) => { expect(plainName(listed)).toBe(plainName(own)); });

  test('the watchlist, the largest holdings and the changes', () => {
    const now = { ...report(holding('NVIDIA CORPORATION', 200, 600), holding('ALPHABET INC', 10, 100, 'A'), holding('ALPHABET INC', 10, 100, 'C'), holding('ISHARES TR', 1, 100, 'I1'), holding('ISHARES TR', 1, 100, 'I2')), options: ['SNOWFLAKE INC'] };
    const before = report(holding('NVIDIA CORPORATION', 100, 300), holding('ALPHABET INC', 20, 200, 'A'), holding('SNOWFLAKE INC', 5, 500));
    const watched = [{ ticker: 'NVDA', name: 'NVIDIA CORP' }, { ticker: 'SNOW', name: 'Snowflake Inc.' }, { ticker: 'AMD', name: 'ADVANCED MICRO DEVICES INC' }];
    const page = readFund(now, before, watched, [...watched, { ticker: 'GOOGL', name: 'Alphabet Inc.' }, { ticker: 'GOOG', name: 'Alphabet Inc.' }]);
    expect(page).toMatchObject({ count: 4, total: 1000 });
    expect(page.watched).toEqual([
      { name: 'NVIDIA CORPORATION', ticker: 'NVDA', move: 'added', change: 1, value: 600, weight: 0.6, options: false },
      { name: 'SNOWFLAKE INC', ticker: 'SNOW', move: 'sold', change: null, value: 500, weight: 0.5, options: true },
    ]);
    expect(page.largest.slice(0, 2).map(({ ticker, move }) => [ticker, move])).toEqual([['NVDA', 'added'], ['GOOGL', 'same']]);
    expect(page.changes.map(({ name, move }) => `${name} ${move}`)).toEqual(['NVIDIA CORPORATION added', 'SNOWFLAKE INC sold', 'ISHARES TR new', 'ISHARES TR new']);
    expect(readFund(now, null, watched).changes).toEqual([]);
  });
  test('a name that the report cut is still found', () => {
    expect(readFund(report(holding('TAIWAN SEMICONDUCTOR MANUFAC', 1, 1)), null, [{ ticker: 'TSM', name: 'TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD' }]).watched).toHaveLength(1);
  });
});
