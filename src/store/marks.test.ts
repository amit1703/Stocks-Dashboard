// @vitest-environment node
import { openDb } from './db';
import { addMark, listMarks, removeMark } from './marks';

test('a mark is kept once per ticker, kind and value, and removed only through its own ticker', () => {
  const db = openDb(':memory:');
  const level = addMark(db, 'NVDA', 'level', 180.5);
  expect(addMark(db, 'NVDA', 'level', 180.5)).toEqual(level);
  const hidden = addMark(db, 'NVDA', 'hiddenLevel', 180.5);
  addMark(db, 'AMD', 'level', 180.5);
  expect(listMarks(db, 'NVDA')).toEqual([level, hidden]);
  removeMark(db, 'AMD', level.id);
  expect(listMarks(db, 'NVDA')).toHaveLength(2);
  removeMark(db, 'NVDA', level.id);
  expect(listMarks(db, 'NVDA')).toEqual([hidden]);
});
