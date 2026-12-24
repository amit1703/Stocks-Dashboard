// @vitest-environment node
import { openDb } from './db';
import { findTicker, parseSecTickers, replaceTickers, searchTickers } from './tickers';

const ROWS = [
  { ticker: 'ENVX', cik: '0001828318', name: 'Enovix Corp' },
  { ticker: 'NVDA', cik: '0001045810', name: 'NVIDIA CORP' },
  { ticker: 'V', cik: '0001403161', name: 'VISA INC.' },
  { ticker: 'VZ', cik: '0000732712', name: 'VERIZON COMMUNICATIONS INC' },
];
function loaded() {
  const db = openDb(':memory:');
  replaceTickers(db, ROWS);
  return db;
}

test('parses the SEC ticker file', () => {
  expect(parseSecTickers({ '0': { cik_str: 1045810, ticker: 'NVDA', title: 'NVIDIA CORP' } }))
    .toEqual([{ ticker: 'NVDA', cik: '0001045810', name: 'NVIDIA CORP' }]);
});

test('finds a ticker whatever its case', () => {
  expect(findTicker(loaded(), 'nvda')).toEqual(ROWS[1]);
  expect(findTicker(loaded(), 'ZZZZ')).toBeNull();
});

test('searches by exact ticker, then ticker prefix, then name', () => {
  const db = loaded();
  expect(searchTickers(db, 'nv')[0]).toEqual({ ticker: 'NVDA', name: 'NVIDIA CORP' });
  expect(searchTickers(db, 'nvidia').map((r) => r.ticker)).toEqual(['NVDA']);
  expect(searchTickers(db, 'v').map((r) => r.ticker)).toEqual(['V', 'VZ', 'ENVX', 'NVDA']);
  expect(searchTickers(db, 'v', 2)).toHaveLength(2);
});

test('a name that starts with the search comes first, then a word that does, larger companies before smaller', () => {
  const db = openDb(':memory:');
  replaceTickers(db, [
    { ticker: 'IMA', cik: '1', name: 'ImageneBio, Inc.' },
    { ticker: 'XNB', cik: '2', name: 'The Nebraska Fund' },
    { ticker: 'NBIS', cik: '3', name: 'Nebius Group N.V.' },
    { ticker: 'AB', cik: '4', name: 'Nebula Corp' },
  ]);
  expect(searchTickers(db, 'neb').map((r) => r.ticker)).toEqual(['NBIS', 'AB', 'XNB', 'IMA']);
});

test('a blank search finds nothing, and % and _ are ordinary characters', () => {
  const db = loaded();
  for (const q of ['  ', '%', '_']) expect(searchTickers(db, q)).toEqual([]);
});

test('replacing drops the old rows', () => {
  const db = loaded();
  replaceTickers(db, [ROWS[0]]);
  expect(findTicker(db, 'NVDA')).toBeNull();
});
