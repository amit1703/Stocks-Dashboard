import { fromCloses } from '@/fixtures/technical/synthetic';
import { findSetup, type SetupEvent } from './setups';
import { DEFAULT_SETTINGS, type Candle, type Mark } from './types';

/** Waves between 90 and 110, so that both ends become levels. It ends in the middle, on the way up.
 *  Too short for a 200-day average, which the waves would cross all the time. */
const WAVES = Array.from({ length: 181 }, (_, i) => 100 + 10 * Math.sin((2 * Math.PI * i) / 20));
/** The same, ending in the middle on the way down. */
const FALLING = WAVES.slice(0, -10);
const find = (daily: Candle[], { marks = [], complete = true }: { marks?: Mark[]; complete?: boolean } = {}) =>
  findSetup(daily, { settings: DEFAULT_SETTINGS, marks, complete });
const setup = (closes: number[], options?: { marks?: Mark[]; complete?: boolean }) => find(fromCloses(closes), options);
const eventOf = <K extends SetupEvent['kind']>(closes: number[], kind: K, of: string, options?: { marks?: Mark[] }) =>
  setup(closes, options)?.events.find((e): e is Extract<SetupEvent, { kind: K }> => e.kind === kind && 'of' in e && e.of === of);

test('a close above a resistance is a breakout, and the chart shows where it was', () => {
  const found = setup([...WAVES, 104, 108, 113])!;
  expect(found.group).toBe('breakout');
  expect(found.events[0]).toMatchObject({ kind: 'break', of: 'level', direction: 'up', daysAgo: 0, price: expect.closeTo(110.5, 0) });
  expect(found).toMatchObject({ close: 113, changePct: expect.closeTo(4.63, 1) });
  expect(found.closes).toHaveLength(63);
  expect(found.guide).toHaveLength(63);
  expect(new Set(found.guide)).toEqual(new Set([(found.events[0] as { price: number }).price]));
});

test('a breakout is shown for three days, with its age', () => {
  expect(eventOf([...WAVES, 104, 108, 113, 114, 115], 'break', 'level')).toMatchObject({ daysAgo: 2 });
  expect(eventOf([...WAVES, 104, 108, 113, 114, 115, 116], 'break', 'level')).toBeUndefined();
});

test('a breakout that fell back is not one', () => {
  expect(eventOf([...WAVES, 104, 108, 113, 107], 'break', 'level')).toBeUndefined();
});

test('a day inside the zone does not hide the breakout after it', () => {
  expect(eventOf([...WAVES, 104, 108, 110.4, 113], 'break', 'level')).toMatchObject({ direction: 'up', daysAgo: 0 });
});

test('of several levels passed at once, the furthest is named', () => {
  const marks: Mark[] = [{ id: 1, ticker: 'X', kind: 'level', value: 115 }];
  expect(eventOf([...WAVES, 104, 108, 118], 'break', 'level', { marks })).toMatchObject({ price: 115 });
});

test('a level that was hidden is not mentioned', () => {
  const marks: Mark[] = [{ id: 1, ticker: 'X', kind: 'hiddenLevel', value: 110.5 }];
  expect(eventOf([...WAVES, 104, 108, 113], 'break', 'level', { marks })).toBeUndefined();
});

test('a price just under a resistance and rising is before a breakout', () => {
  const found = setup([...WAVES, 103, 106, 109.6])!;
  expect(found.group).toBe('nearBreakout');
  expect(eventOf([...WAVES, 103, 106, 109.6], 'near', 'level')).toMatchObject({
    side: 'below', inside: false, price: expect.closeTo(110.5, 0), pctAway: expect.closeTo(0.8, 0),
  });
});

test('a price that entered the zone from below is at the resistance', () => {
  expect(eventOf([...WAVES, 103, 106, 110.5], 'near', 'level')).toMatchObject({ side: 'below', inside: true });
});

test('a price that moves away from a resistance, or is far from it, is not near it', () => {
  expect(eventOf([...WAVES, 104, 107, 109.9, 109.8, 109.7, 109.6, 109.5, 109.4], 'near', 'level')).toBeUndefined();
  expect(eventOf([...WAVES, 103, 105], 'near', 'level')).toBeUndefined();
});

test('the same downwards: a broken support, and a price just above one', () => {
  expect(setup([...FALLING, 96, 92, 87])).toMatchObject({ group: 'breakdown' });
  expect(eventOf([...FALLING, 96, 92, 87], 'break', 'level')).toMatchObject({ direction: 'down', price: expect.closeTo(89.5, 0) });
  expect(setup([...FALLING, 97, 94, 90.4])).toMatchObject({ group: 'nearSupport' });
  expect(eventOf([...FALLING, 97, 94, 90.4], 'near', 'level')).toMatchObject({ side: 'above', inside: false });
});

test('a close on the other side of the 200-day average, whose line the chart then shows', () => {
  const closes = [...Array(300).fill(100), 98, 98, 98, 98, 98, 98, 103];
  expect(eventOf(closes, 'break', 'sma200d')).toMatchObject({ direction: 'up', daysAgo: 0, price: expect.closeTo(99.96, 1) });
  const { guide } = setup(closes)!;
  expect(guide![0]).toBe(100);
  expect(guide!.at(-1)).toBeCloseTo(99.96, 1);
});

test('a price that comes down to its 200-day average is near it', () => {
  const closes = [...Array(300).fill(100), 104, 104, 104, 104, 103, 102, 100.5];
  expect(eventOf(closes, 'near', 'sma200d')).toMatchObject({ side: 'above', inside: false, pctAway: expect.closeTo(-0.4, 0) });
});

test('volume of at least twice its average, and a CCI beyond 200', () => {
  const daily = fromCloses(Array(100).fill(100));
  daily[99].v = 3000;
  expect(find(daily)).toMatchObject({ group: 'unusual', guide: null, events: [{ kind: 'volume', ratio: expect.closeTo(2.88, 1) }] });
  daily[99].v = 1500;
  expect(find(daily)).toBeNull();
  const jump = setup([...Array(100).fill(100), 100.2, 99.8, 100.2, 99.8, 100.2, 104])!;
  expect(jump.events).toContainEqual({ kind: 'momentum', cci: expect.any(Number) });
});

test('while the session is open, volume is that of the last finished day', () => {
  const daily = fromCloses(Array(100).fill(100));
  daily[98].v = 3000;
  expect(find(daily)).toBeNull();
  expect(find(daily, { complete: false })).toMatchObject({ group: 'unusual' });
});

test('a quiet stock and one with a few days of history have nothing to show', () => {
  expect(setup(Array(300).fill(100))).toBeNull();
  for (const days of [1, 5, 6, 10, 20]) expect(setup(WAVES.slice(0, days))?.events.some((e) => e.kind === 'break') ?? false).toBe(false);
});
