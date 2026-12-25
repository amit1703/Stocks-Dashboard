import { fromCloses } from '@/fixtures/technical/synthetic';
import { findSetup, type SetupEvent } from './setups';
import { DEFAULT_SETTINGS, type Candle, type Mark } from './types';

/** Four waves of 40 days between 90 and 110, ending in the middle on the way up. Highs reach half a dollar further. */
const WAVES = Array.from({ length: 161 }, (_, i) => 100 + 10 * Math.sin((2 * Math.PI * i) / 40));
const RISE = [102, 104, 106, 108];
/** Upside down around 100. */
const flip = (closes: number[]) => closes.map((close) => 200 - close);
interface Options { marks?: Mark[]; complete?: boolean; }
const find = (daily: Candle[], { marks = [], complete = true }: Options = {}) => findSetup(daily, { settings: DEFAULT_SETTINGS, marks, complete });
const setup = (closes: number[], options?: Options) => find(fromCloses(closes), options);
const eventOf = <K extends SetupEvent['kind']>(found: ReturnType<typeof find>, kind: K) =>
  found?.events.find((event): event is Extract<SetupEvent, { kind: K }> => event.kind === kind);
const mark = (kind: Mark['kind'], value: number): Mark => ({ id: 1, ticker: 'X', kind, value });

test('a sharp close above a price that turned back several rises is a breakout, with the facts behind it', () => {
  const found = setup([...WAVES, ...RISE, 113])!;
  expect(found).toMatchObject({ group: 'breakout', close: 113, changePct: expect.closeTo(4.63, 1) });
  const event = eventOf(found, 'break')!;
  expect(event).toMatchObject({ direction: 'up', daysAgo: 0, pctAway: expect.closeTo(2.26, 1), volume: 1 });
  expect(event.line).toMatchObject({ price: 110.5, held: 165, yearExtreme: false, own: false });
  expect(event.line.touches.map((touch) => touch.price)).toEqual([110.5, 110.5, 110.5, 110.5]);
});

test('the small chart has six months, the line, and the touches that it still shows', () => {
  const { closes, guide, touches } = setup([...WAVES, ...RISE, 113])!;
  expect(closes).toHaveLength(126);
  expect(guide).toEqual(Array(126).fill(110.5));
  expect(touches).toHaveLength(3);
  for (const { i, price } of touches) expect(closes[i] + 0.5).toBeCloseTo(price);
});

test('a breakout is news for five days, with its age', () => {
  expect(eventOf(setup([...WAVES, ...RISE, 113, 113, 113, 113, 113]), 'break')).toMatchObject({ daysAgo: 4 });
  expect(eventOf(setup([...WAVES, ...RISE, 113, 113, 113, 113, 113, 113]), 'break')).toBeUndefined();
});

test('no breakout: one that fell back, one by a hair, and one without a sharp rise or volume', () => {
  expect(eventOf(setup([...WAVES, ...RISE, 113, 109]), 'break')).toBeUndefined();
  expect(eventOf(setup([...WAVES, ...RISE, 110.6]), 'break')).toBeUndefined();
  const creeping = fromCloses([...WAVES, ...RISE, 109, 110, 111]);
  expect(eventOf(find(creeping), 'break')).toBeUndefined();
  creeping.at(-1)!.v = 1500;
  expect(eventOf(find(creeping), 'break')).toMatchObject({ daysAgo: 0, volume: 1.5 });
});

// This is what made the first version name breakouts that nobody could see on the chart.
test('a price that was closed above in the last three months is no line', () => {
  const closes = [...WAVES.slice(0, 120), 104, 109, 113, 109, 104, ...WAVES.slice(120), ...RISE, 112];
  expect(eventOf(setup(closes), 'break')).toBeUndefined();
});

test('one turn is no line, unless it is the high of the year', () => {
  const once = (days: number) => [...Array.from({ length: days }, (_, i) => 80 + (20 * i) / days), 98, 95, 92, ...Array(70).fill(90), 92, 95, 98, 102];
  expect(eventOf(setup(once(100)), 'break')).toBeUndefined();
  expect(eventOf(setup(once(200)), 'break')).toMatchObject({ line: { yearExtreme: true, touches: [expect.anything()], held: 252 } });
});

test('a rising price less than a day of trading below the line is close to a breakout', () => {
  const found = setup([...WAVES, ...RISE, 109.5])!;
  expect(found.group).toBe('nearBreakout');
  expect(eventOf(found, 'near')).toMatchObject({ side: 'above', line: { price: 110.5 }, pctAway: expect.closeTo(0.91, 1), recentPct: expect.closeTo(9.5, 1) });
});

test('a price far from the line, or falling away from it, is not close to a breakout', () => {
  expect(eventOf(setup([...WAVES, 102, 104, 106]), 'near')).toBeUndefined();
  expect(eventOf(setup([...WAVES, ...RISE, 110, 110, 109.9, 109.8, 109.7, 109.6, 109.5]), 'near')).toBeUndefined();
});

test('the same downwards: a broken support, and a price that falls to one', () => {
  const broken = setup(flip([...WAVES, ...RISE, 113]))!;
  expect(broken.group).toBe('breakdown');
  expect(eventOf(broken, 'break')).toMatchObject({ direction: 'down', pctAway: expect.closeTo(-2.79, 1), line: { price: 89.5, held: 165 } });
  const near = setup(flip([...WAVES, ...RISE, 109.5]))!;
  expect(near.group).toBe('nearSupport');
  expect(eventOf(near, 'near')).toMatchObject({ side: 'below', line: { price: 89.5 }, pctAway: expect.closeTo(-1.1, 1), recentPct: expect.closeTo(-9.5, 1) });
});

test('a line of the owner counts without touches, and a hidden one does not count', () => {
  const quiet = Array<number>(60).fill(100);
  expect(eventOf(setup([...quiet, 102], { marks: [mark('level', 101)] }), 'break')).toMatchObject({ line: { price: 101, touches: [], own: true } });
  expect(eventOf(setup([...WAVES, ...RISE, 113], { marks: [mark('hiddenLevel', 110.5)] }), 'break')).toBeUndefined();
  expect(eventOf(setup(flip([...WAVES, ...RISE, 113]), { marks: [mark('hiddenLevel', 89.5)] }), 'break')).toBeUndefined();
});

test('while the session is open, the volume of a break today is not known yet', () => {
  expect(eventOf(setup([...WAVES, ...RISE, 113], { complete: false }), 'break')).toMatchObject({ volume: null });
  expect(eventOf(setup([...WAVES, ...RISE, 113, 114], { complete: false }), 'break')).toMatchObject({ daysAgo: 1, volume: 1 });
});

test('a cross of the 200-day average after a long time on one side, with the average as the line', () => {
  const above = Array.from({ length: 300 }, (_, i) => 80 + i / 10);
  const below = Array<number>(45).fill(96);
  const found = setup([...above, ...below, 103])!;
  expect(found.group).toBe('average');
  expect(eventOf(found, 'average')).toMatchObject({ direction: 'up', daysAgo: 0, held: 45, price: expect.closeTo(100.7, 0) });
  expect(found.guide!.at(-1)).toBe(eventOf(found, 'average')!.price);
  expect(eventOf(setup([...above, ...below.slice(10), 103]), 'average')).toBeUndefined();
});

test('strong momentum is a rise of a fifth in three months that holds near its high', () => {
  const rise = Array.from({ length: 400 }, (_, i) => 100 * 1.004 ** i);
  expect(setup(rise)).toMatchObject({ group: 'momentum', guide: null, events: [{ kind: 'momentum', risePct: expect.closeTo(28.6, 0), pctFromHigh: 0 }] });
  expect(eventOf(setup(rise.map((_, i) => 100 * 1.002 ** i)), 'momentum')).toBeUndefined();
  expect(eventOf(setup([...rise, rise.at(-1)! * 0.93]), 'momentum')).toBeUndefined();
});

test('volume of at least twice its average, with the move of that day; while the session is open, of the day before', () => {
  const daily = fromCloses([...Array<number>(99).fill(100), 100.5]);
  daily[99].v = 3000;
  expect(find(daily)).toMatchObject({ group: 'unusual', guide: null, touches: [], events: [{ kind: 'volume', ratio: expect.closeTo(2.88, 1), movePct: expect.closeTo(0.5) }] });
  expect(find(daily, { complete: false })).toBeNull();
  daily[99].v = 1500;
  daily[98].v = 3000;
  expect(find(daily)).toBeNull();
  expect(find(daily, { complete: false })).toMatchObject({ events: [{ kind: 'volume', movePct: 0 }] });
});

test('a quiet stock and one with a few days of history have nothing to show', () => {
  expect(setup(Array(300).fill(100))).toBeNull();
  for (const days of [1, 2, 5, 6, 14, 15, 20]) expect(setup(WAVES.slice(0, days))).toBeNull();
});
