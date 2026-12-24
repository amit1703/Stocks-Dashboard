import type { Candle } from '@/src/technical/types';
import { pausing } from './pausing';

test('a source that failed for two stocks in a row rests for a minute, and one success clears the count', async () => {
  let time = 0;
  const fetchCandles = vi.fn(async (): Promise<Candle[] | null> => { throw new Error('down'); });
  const source = pausing({ id: 'yahoo', fetchCandles }, () => new Date(time));
  const ask = (ticker: string) => source.fetchCandles(ticker, '1d');

  await expect(ask('A')).rejects.toThrow('down');
  fetchCandles.mockResolvedValueOnce(null);
  expect(await ask('B')).toBeNull();
  await expect(ask('C')).rejects.toThrow('down');
  await expect(ask('D')).rejects.toThrow('down');
  await expect(ask('E')).rejects.toThrow('not asked again yet');
  expect(fetchCandles).toHaveBeenCalledTimes(4);
  time += 60_000;
  await expect(ask('E')).rejects.toThrow('down');
  expect(fetchCandles).toHaveBeenCalledTimes(5);
});

test('one stock that always fails does not stop the others', async () => {
  const fetchCandles = vi.fn(async (ticker: string): Promise<Candle[] | null> => { if (ticker === 'ODD') throw new Error('nonsense'); return []; });
  const source = pausing({ id: 'yahoo', fetchCandles }, () => new Date(0));
  for (const interval of ['1h', '5m', '1h'] as const) await expect(source.fetchCandles('ODD', interval)).rejects.toThrow('nonsense');
  expect(await source.fetchCandles('NVDA', '1d')).toEqual([]);
});
