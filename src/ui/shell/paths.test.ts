import { technicalPath, timeframeFromQuery } from './paths';

test('technicalPath leaves the daily timeframe out of the address', () => {
  expect(technicalPath('nvda')).toBe('/technical/NVDA');
  expect(technicalPath('NVDA', '1d')).toBe('/technical/NVDA');
  expect(technicalPath('NVDA', '4h')).toBe('/technical/NVDA?tf=4h');
  expect(technicalPath('NVDA', '1h')).toBe('/technical/NVDA?tf=1h');
});

test('timeframeFromQuery reads the timeframe back, and is daily for anything else', () => {
  expect(timeframeFromQuery({ tf: '4h' })).toBe('4h');
  expect(timeframeFromQuery({ tf: '1h' })).toBe('1h');
  expect(timeframeFromQuery({ tf: '5m' })).toBe('1d');
  expect(timeframeFromQuery({ tf: ['1h', '4h'] })).toBe('1d');
  expect(timeframeFromQuery({})).toBe('1d');
});
