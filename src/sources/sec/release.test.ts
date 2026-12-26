import { exhibitsIn, indexUrl, isResultsText, likelyReleases, parseReleases, textOf, type Release } from './release';

const release = (at: string, more: Partial<Release> = {}): Release => ({ at: `${at}T12:00:00.000Z`, accession: `0001-26-${at}`, document: 'main.htm', form: '6-K', size: 30_000, ...more });
const NOW = new Date('2026-12-26T09:00:00Z');

test('only filings that can hold results are kept', () => {
  const json = { filings: { recent: {
    accessionNumber: ['a', 'b', 'c', 'd'], acceptanceDateTime: Array(4).fill('2026-11-12T12:00:00.000Z'), form: ['8-K', '8-K', '6-K', '4'],
    items: ['2.02,9.01', '5.02', '', ''], primaryDocument: ['a.htm', 'b.htm', 'c.htm', 'd.xml'], size: [1, 2, 3, 4],
  } } };
  expect(parseReleases(json).map(({ accession, size }) => [accession, size])).toEqual([['a', 1], ['c', 3]]);
  expect(parseReleases({})).toEqual([]);
});

test('a foreign company: the large filings first, by the sizes of the 6-Ks of Nebius', () => {
  const list = [release('2026-11-12', { accession: 'statements', size: 2_076_398 }), release('2026-11-12', { accession: 'letter', size: 5_207_217 }),
    release('2026-10-22'), release('2026-08-12', { accession: 'before', size: 3_853_739 })];
  expect(likelyReleases(list, NOW).map(({ accession }) => accession)).toEqual(['letter']);
  expect(likelyReleases(list, new Date('2026-11-20')).map(({ accession }) => accession)).toEqual(['letter', 'before']);
});

test('a US company: its newest results, and none when they are old', () => {
  const list = [release('2026-11-19', { form: '8-K', accession: 'new' }), release('2026-08-27', { form: '8-K' })];
  expect(likelyReleases(list, NOW).map(({ accession }) => accession)).toEqual(['new']);
  expect(likelyReleases([release('2026-05-01', { form: '8-K' })], NOW)).toEqual([]);
});

test('the exhibits are found in the index of a filing', () => {
  expect(indexUrl('0001513845', release('x', { accession: '0001104659-26-126008' })))
    .toBe('https://www.sec.gov/Archives/edgar/data/1513845/000110465926126008/0001104659-26-126008-index.htm');
  const row = (name: string, type: string) => `<tr class="evenRow">
    <td scope="row">2</td><td scope="row">EXHIBIT</td><td scope="row"><a href="/Archives/edgar/data/1/2/${name}">${name}</a></td><td scope="row">${type}</td></tr>`;
  expect(exhibitsIn(`<table>${row('main.htm', '6-K')}${row('ex1.htm', 'EX-99.1')}${row('ex2.htm', 'EX-99.2')}${row('a.jpg', 'GRAPHIC')}${row('ex10.htm', 'EX-10.1')}</table>`))
    .toEqual(['ex1.htm', 'ex2.htm']);
});

test('the text of a filing keeps rows and paragraphs apart', () => {
  expect(textOf('<head><title>x</title></head><p>ARR of&nbsp;$6.4&#160;billion &amp; more</p><table><tr><td>Revenue</td><td>$</td><td>980.8</td></tr><tr><td>Cost</td></tr></table>'))
    .toBe('ARR of $6.4 billion & more\nRevenue $ 980.8\nCost');
});

test('knows results from another filing', () => {
  expect(isResultsText('Nebius reports third quarter 2026 financial results. Revenue of $980.8 million')).toBe(true);
  expect(isResultsText('Notice of the annual meeting of shareholders on 12 May')).toBe(false);
});
