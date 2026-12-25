import { BIG_STOCKS } from '@/src/technical/bigStocks';
import { TECH_COMPANIES } from '@/src/strength/techCompanies';
import { companyName, tickersNamed } from './names';

test('the lists of both screens give a company the same name, which is never only its ticker', () => {
  const names = new Map(TECH_COMPANIES.map(({ ticker, name }) => [ticker, name]));
  for (const { ticker, name } of BIG_STOCKS) expect(names.get(ticker) ?? name).toBe(name);
  for (const { ticker, name } of [...TECH_COMPANIES, ...BIG_STOCKS]) expect(name).not.toBe(ticker);
});

test('a company of the lists has its short name, whatever the SEC calls it', () => {
  expect(companyName('NVDA', 'NVIDIA CORP')).toBe('NVIDIA');
  expect(companyName('tsm', 'TAIWAN SEMICONDUCTOR MANUFACTURING CO LTD')).toBe('TSMC');
  expect(companyName('AMD', 'ADVANCED MICRO DEVICES INC')).toBe('Advanced Micro Devices');
});

test.each([
  ['CSCO', 'CISCO SYSTEMS, INC.', 'Cisco Systems'],
  ['ENVX', 'Enovix Corp', 'Enovix'],
  ['KO', 'COCA COLA CO', 'Coca Cola'],
  ['GS', 'GOLDMAN SACHS GROUP INC', 'Goldman Sachs Group'],
  ['BLK', 'SMITH & CO', 'Smith'],
  ['BAC', 'BANK OF AMERICA CORP /DE/', 'Bank of America'],
  ['T', 'AT&T INC.', 'AT&T'],
  ['NVO', 'NOVO NORDISK A/S', 'Novo Nordisk'],
  ['CVS', 'CVS HEALTH Corp', 'CVS Health'],
  ['UPS', 'UNITED PARCEL SERVICE INC', 'United Parcel Service'],
  ['NYT', 'NEW YORK TIMES CO', 'New York Times'],
  ['RY', 'ROYAL BANK OF CANADA', 'Royal Bank of Canada'],
  ['MCD', "MCDONALDS CORP", 'McDonald\'s'],
  ['IBN', 'ICICI BANK LTD', 'Icici Bank'],
  ['CO', 'CO', 'CO'],
  ['SPYX', 'SPYX', 'SPYX'],
])('the SEC name of %s, %s, becomes %s', (ticker, official, short) => {
  expect(companyName(ticker, official)).toBe(short);
  expect(companyName(ticker, short)).toBe(short);
});

test.each([
  ['אנבידיה', 'NVDA'], ['אנווידיה', 'NVDA'], ['אנבי', 'NVDA'], ['אפל', 'AAPL'], ['גוגל', 'GOOGL'], ['google', 'GOOGL'],
  ['פייסבוק', 'META'], ['tsmc', 'TSM'], ['ויזה', 'V'], ['וויזה', 'V'], ['ג׳יי פי מורגן', 'JPM'], ["ג'יי פי", 'JPM'], ['נביוס', 'NBIS'], ['סנופלייק', 'SNOW'],
])('%s finds %s', (query, ticker) => {
  expect(tickersNamed(query)).toContain(ticker);
});

test('a name is found by the start of any of its words, and not by their middle', () => {
  expect(tickersNamed('materials')).toEqual(['AMAT']);
  expect(tickersNamed('בידיה')).toEqual([]);
  expect(tickersNamed(' ')).toEqual([]);
});
