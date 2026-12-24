// @vitest-environment node
import { openDb } from './db';
import { addTicker, listTickers, removeTicker } from './watchlist';

test('lists tickers oldest first, once each, upper-cased', () => {
  const db = openDb(':memory:');
  addTicker(db, 'nvda');
  addTicker(db, 'AMD');
  addTicker(db, 'NVDA');
  expect(listTickers(db)).toEqual(['NVDA', 'AMD']);
  removeTicker(db, 'nvda');
  addTicker(db, 'NVDA');
  expect(listTickers(db)).toEqual(['AMD', 'NVDA']);
});
