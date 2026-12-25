import { fromCloses } from '@/fixtures/technical/synthetic';
import { cci, ema, sma } from './indicators';
import { buildReadout, withSetup, type DailyLines } from './readout';
import type { AnchoredVwap, Level } from './types';

const linesOf = (candles: ReturnType<typeof fromCloses>): DailyLines => {
  const closes = candles.map((c) => c.c);
  return {
    sma200d: sma(closes, 200), sma200w: closes.map(() => null), ema21: ema(closes, 21), ema9: ema(closes, 9),
    volumeAvg50: sma(candles.map((c) => c.v), 50), cci20: cci(candles, 20),
  };
};
const level = (kind: Level['kind'], price: number): Level =>
  ({ id: `${price}`, kind, price, low: price, high: price, touches: [], score: 1, origin: 'auto' });
const rising = fromCloses(Array.from({ length: 300 }, (_, i) => 100 + i));

test('distances of lines and VWAPs are the close against them, and those of levels are the level against the close', () => {
  const vwap: AnchoredVwap = { id: 'anchor-1', anchorT: 1, points: [], last: 380, markId: 1 };
  const readout = buildReadout(rising, linesOf(rising), [level('support', 350), level('support', 390), level('resistance', 410), level('resistance', 420)],
    null, [vwap, { ...vwap, last: null }], [], true);
  expect(readout.close).toBe(399);
  expect(readout.changePct).toBeCloseTo(100 / 398, 6);
  expect(readout.pctFrom.sma200d).toBeCloseTo((399 / 299.5 - 1) * 100, 6);
  expect(readout.pctFrom.sma200w).toBeNull();
  expect(readout.nearestSupport).toMatchObject({ price: 390, pctAway: expect.closeTo((390 / 399 - 1) * 100, 6) });
  expect(readout.nearestResistance!.price).toBe(410);
  expect(readout.avwaps).toEqual([{ anchorT: 1, pctAway: expect.closeTo(5, 6) }]);
  expect(readout.trend).toEqual({ short: 'up', medium: null, long: 'up' });
  expect(readout.high52w.price).toBe(399.5);
  expect(readout.low52w.price).toBe(399 - 251 - 0.5);
});

test('volume and CCI of an unfinished bar come from the bar before it', () => {
  const candles = rising.map((c, i) => ({ ...c, v: i === 298 ? 2000 : i === 299 ? 10 : 1000 }));
  const lines = linesOf(candles);
  const read = (complete: boolean) => buildReadout(candles, lines, [], null, [], [], complete);
  expect(read(false).relVolume).toBeCloseTo(2000 / 1020, 6);
  expect(read(true).relVolume).toBeLessThan(0.02);
  expect(read(false).cci!.value).toBe(lines.cci20[298]);
  expect(read(true).cci).toEqual({ value: lines.cci20[299], zone: 'overbought' });
});

test('the EMA cross counts the bars since the order changed', () => {
  const read = (closes: number[]) => { const candles = fromCloses(closes); return buildReadout(candles, linesOf(candles), [], null, [], [], true).emaCross; };
  const falling = Array.from({ length: 60 }, (_, i) => 200 - i);
  expect(read([...falling, 400])).toEqual({ state: 'above', barsSince: 0 });
  expect(read([...falling, 400, 400, 400])).toEqual({ state: 'above', barsSince: 2 });
  expect(read(falling.slice(0, 20))).toBeNull();
});

test('a single bar has no change and nothing divides by zero', () => {
  const candles = fromCloses([10], 0);
  const readout = buildReadout(candles, linesOf(candles), [], null, [], [], false);
  expect(readout).toMatchObject({ changePct: null, relVolume: null, cci: null, emaCross: null, high52w: { price: 10, pctAway: 0 } });
});

test('a weak level is never the nearest one', () => {
  const read = (levels: Level[]) => buildReadout(rising, linesOf(rising), levels, null, [], [], true);
  const weak: Level = { ...level('support', 390), weak: true };
  expect(read([level('support', 350), weak]).nearestSupport!.price).toBe(350);
  expect(read([weak]).nearestSupport).toBeNull();
});

test('beside a setup, the nearest level is the one that the setup is about', () => {
  const readout = buildReadout(rising, linesOf(rising), [level('support', 350), level('resistance', 420)], null, [], [], true);
  const line = { price: 405, touches: [{ t: 1, price: 404 }, { t: 2, price: 405 }], held: 100, yearExtreme: false, own: false };
  const both = withSetup(readout, { events: [{ kind: 'near', side: 'above', line, pctAway: 1.5, recentPct: 2 }] });
  expect(both.nearestResistance).toEqual({ price: 405, pctAway: 1.5, touches: 2 });
  expect(both.nearestSupport!.price).toBe(350);
  expect(withSetup(readout, null)).toEqual(readout);
});
