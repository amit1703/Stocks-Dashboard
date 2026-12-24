import type { Candle } from '@/src/technical/types';
import { pausing } from './pausing';

test('a source that failed twice in a row rests for a minute, and one success clears the count', async () => {
  let time = 0;
  const fetchCandles = vi.fn(async (): Promise<Candle[] | null> => { throw new Error('down'); });
  const source = pausing({ id: 'yahoo', fetchCandles }, () => new Date(time));
  const ask = () => source.fetchCandles('NVDA', '1d');

  await expect(ask()).rejects.toThrow('down');
  fetchCandles.mockResolvedValueOnce(null);
  expect(await ask()).toBeNull();
  await expect(ask()).rejects.toThrow('down');
  await expect(ask()).rejects.toThrow('down');
  await expect(ask()).rejects.toThrow('not asked again yet');
  expect(fetchCandles).toHaveBeenCalledTimes(4);
  time += 60_000;
  await expect(ask()).rejects.toThrow('down');
  expect(fetchCandles).toHaveBeenCalledTimes(5);
});
