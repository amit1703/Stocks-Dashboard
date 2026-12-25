import { samplePage } from '@/fixtures/technical/samplePage';
import type { KeyLine, SetupEvent } from '@/src/technical/setups';
import type { Level } from '@/src/technical/types';
import { buildChartModel, levelsToChoose, mainOverlays } from './chartModel';
import { DEFAULT_ON, OVERLAY_IDS, overlaysFor, type OverlaySwitch } from './overlays';

const daily = samplePage('NVDA', '1d');
const all = new Set<OverlaySwitch>(OVERLAY_IDS);
const without = (...ids: OverlaySwitch[]) => new Set(OVERLAY_IDS.filter((id) => !ids.includes(id)));

test('with everything on there is one line per line of the page and per anchored VWAP, without gaps', () => {
  const { lines } = buildChartModel(daily, all);
  expect(lines.map((line) => line.id).sort())
    .toEqual([...Object.keys(daily.lines), ...daily.anchoredVwaps.map((a) => a.id)].sort());
  expect(lines.every((line) => line.data.length > 0 && line.data.every((point) => typeof point.value === 'number'))).toBe(true);
});

test('each line is in its pane', () => {
  const panes = Object.fromEntries(buildChartModel(daily, all).lines.map((line) => [line.id, line.pane]));
  expect(panes).toMatchObject({ sma200d: 'price', volumeAvg50: 'volume', cci20: 'cci' });
});

test('a line without a single value is left out', () => {
  const page = samplePage('NVDA', '1d');
  page.lines.sma200w = page.candles.map(({ t }) => ({ t, v: null }));
  expect(buildChartModel(page, all).lines.map((line) => line.id)).not.toContain('sma200w');
});

test('no line runs over a gap', () => {
  const page = samplePage('NVDA', '4h');
  page.lines.ema9 = page.lines.ema9!.map((point, i) => (i === 30 ? { ...point, v: null } : point));
  const { data } = buildChartModel(page, all).lines.find((l) => l.id === 'ema9')!;
  expect(data.filter((p) => p.last).map((p) => p.time)).toEqual([page.candles[29].t]);
});

test('the long averages are twice as thick as the short ones, and the volume average is dashed', () => {
  const lines = Object.fromEntries(buildChartModel(daily, all).lines.map((line) => [line.id, line]));
  expect([lines.sma200d.width, lines.sma200w.width, lines.ema21.width, lines.ema9.width]).toEqual([2, 2, 1, 1]);
  expect(lines.volumeAvg50.dashed).toBe(true);
});

test('the chart shows the two nearest levels on each side, and all that the owner added', () => {
  const at = (kind: 'support' | 'resistance', factor: number, origin: 'auto' | 'manual' = 'auto') => {
    const price = daily.readout.close * factor;
    return { ...daily.levels[0], id: `${factor}`, kind, price, low: price, high: price, origin };
  };
  const levels = [at('resistance', 1.3, 'manual'), at('resistance', 1.2), at('resistance', 1.1), at('resistance', 1.05), at('support', 0.95), at('support', 0.9), at('support', 0.8)];
  expect(buildChartModel({ ...daily, levels }, all).levels.map((l) => [l.name, l.dashed]))
    .toEqual([['R4', true], ['R2', false], ['R1', false], ['S1', false], ['S2', false]]);
  // Hiding the nearest support leaves its place empty: the third one does not come in.
  const [hidden] = levels.splice(4, 1);
  expect(buildChartModel({ ...daily, levels, hiddenLevels: [hidden] }, all).levels.map((l) => l.price / daily.readout.close))
    .toEqual([1.3, 1.1, 1.05, 0.9].map((factor) => expect.closeTo(factor)));
});

test('a weak level is drawn only when the reader chose it', () => {
  const [first] = daily.levels;
  const weak: Level = { ...first, weak: true };
  const page = { ...daily, setup: null, levels: [weak] };
  expect(buildChartModel(page, all).levels).toEqual([]);
  expect(buildChartModel(page, all, [], false, [{ price: weak.price, on: true }]).levels).toHaveLength(1);
});

test('an overlay that is off is not in the model', () => {
  expect(buildChartModel(daily, without('ema9')).lines.map((line) => line.id)).not.toContain('ema9');
  const model = buildChartModel(daily, without('levels', 'volume', 'channel', 'trendLines', 'pivots', 'anchoredVwap', 'volumeProfile'));
  expect(model).toMatchObject({ levels: [], volume: [], segments: [], markers: [], profile: [] });
  expect(model.lines.map((line) => line.id)).not.toContain('volumeAvg50');
  expect(model.candles).toHaveLength(daily.candles.length);
});

test('volume bars take the colour of their candle', () => {
  const { volume } = buildChartModel(daily, all);
  expect(volume[daily.candles.findIndex((c) => c.c > c.o)].color).toContain('var(--candle-up)');
  expect(volume[daily.candles.findIndex((c) => c.c < c.o)].color).toContain('var(--candle-down)');
});

test('each level is a line at its price with its short name, thicker when it is strong', () => {
  const page = samplePage('NVDA', '1d');
  page.levels[1].score = 3;
  const { levels } = buildChartModel(page, all);
  expect(levels.map(({ name, price, color, strong }) => [name, price, color, strong])).toEqual([
    ['R1', page.levels[0].price, 'var(--candle-down)', false], ['S1', page.levels[1].price, 'var(--candle-up)', true],
  ]);
});

test('the trend line, and the three lines of the channel, run between two points', () => {
  const { segments } = buildChartModel(daily, all);
  expect(segments.map((s) => [s.id, s.dashed])).toEqual([['trend-up', false], ['channel-mid', false], ['channel-upper', true], ['channel-lower', true]]);
  expect(segments.every((s) => s.data.length === 2)).toBe(true);
  expect(segments[2].data[0].value).toBeCloseTo(daily.channel!.from.mid + daily.channel!.halfWidth);
});

test('no channel gives no channel lines', () => {
  expect(buildChartModel({ ...daily, channel: null }, all).segments.map((s) => s.id)).toEqual(['trend-up']);
});

test('pivots are placed by their time, and those outside the candles are dropped', () => {
  const page = samplePage('NVDA', '1d');
  const outside = { i: 3, t: page.candles[0].t - 86_400, side: 'high' as const, price: 100 };
  const { markers } = buildChartModel({ ...page, pivots: [outside, ...page.pivots] }, all);
  expect(markers.map((m) => m.time)).toEqual(page.pivots.map((p) => p.t));
});

test('the switches of each timeframe', () => {
  for (const timeframe of ['1h', '4h'] as const) {
    const ids = overlaysFor(timeframe, true);
    expect(ids).toEqual(expect.arrayContaining(['volumeProfile', 'anchoredVwap', 'ema9', 'ema21', 'levels', 'volume', 'cci20']));
    for (const id of ['trendLines', 'channel', 'pivots', 'sma200d', 'sma200w']) expect(ids).not.toContain(id);
  }
  expect(overlaysFor('1d', false)).not.toContain('anchoredVwap');
  expect(DEFAULT_ON).toEqual(OVERLAY_IDS.filter((id) => !['trendLines', 'channel', 'pivots'].includes(id)));
});

test('results are marked under the candle of their day', () => {
  const candle = daily.candles[1200];
  const reportedAt = [candle.t + 21 * 3600];
  expect(buildChartModel(daily, all, reportedAt).earnings).toEqual([{ time: candle.t, low: candle.l }]);
  expect(buildChartModel(daily, without('earnings'), reportedAt).earnings).toEqual([]);
});

describe('the lines of the setup', () => {
  const at = (back: number) => daily.candles.at(-1 - back)!;
  const line = (price: number, own = false): KeyLine =>
    ({ price, touches: own ? [] : [{ t: at(90).t, price: price * 0.99 }, { t: at(40).t, price }], held: 120, yearExtreme: false, own });
  const level = (price: number, rest: Partial<Level> = {}): Level => ({ ...daily.levels[0], id: `${price}`, price, low: price * 0.995, high: price * 1.005, ...rest });
  const withSetup = (events: SetupEvent[], levels: Level[] = daily.levels) => ({ ...daily, levels, setup: { group: 'breakout' as const, events } });
  const broke = (key: KeyLine): SetupEvent => ({ kind: 'break', direction: 'up', line: key, daysAgo: 2, pctAway: 1, volume: 2 });

  test('a broken resistance is drawn with its touches and the day of the break, however far the other levels are', () => {
    const model = buildChartModel(withSetup([broke(line(100))]), all);
    expect(model.setup).toMatchObject({
      lines: [{ id: 'key-100', role: 'brokenResistance', price: 100, dashed: false }],
      zones: [{ from: at(90).t, top: 100, bottom: 99 }],
      touches: [{ time: at(90).t, price: 99, side: 'above' }, { time: at(40).t, price: 100, side: 'above' }],
      marks: [{ time: at(2).t, price: at(2).l, side: 'below' }],
      path: null,
    });
  });

  test('a support that the price comes near to has touches below, and its mark is at the last candle', () => {
    const model = buildChartModel(withSetup([{ kind: 'near', side: 'below', line: line(100), pctAway: -1, recentPct: -3 }]), all);
    expect(model.setup).toMatchObject({ lines: [{ role: 'support' }], touches: [{ side: 'below' }, { side: 'below' }], marks: [{ time: at(0).t, side: 'below' }] });
  });

  test('it takes the place of a level at the same price, and only of that one', () => {
    const levels = [level(100), level(110), level(100, { id: 'mine', origin: 'manual' }), level(99.9, { id: 'near mine', origin: 'manual' })];
    expect(buildChartModel(withSetup([broke(line(100))], levels), all).levels.map((one) => one.id)).toEqual(['110', 'near mine']);
  });

  test('it is drawn with every layer off, and an intraday chart has only the line', () => {
    const page = withSetup([broke(line(100))]);
    expect(buildChartModel(page, new Set()).setup).toEqual(buildChartModel(page, all).setup);
    const hourly = buildChartModel({ ...samplePage('NVDA', '1h'), setup: page.setup }, all);
    expect(hourly.setup).toMatchObject({ lines: [{ price: 100 }], touches: [], marks: [] });
    expect(buildChartModel({ ...daily, setup: null }, all).setup).toBeNull();
  });

  test('a setup without a line is marked on the chart too', () => {
    const { setup } = buildChartModel(withSetup([{ kind: 'momentum', risePct: 40, pctFromHigh: 1 }]), new Set());
    expect(setup).toMatchObject({ lines: [], marks: [{ time: at(0).t, side: 'above' }], path: { from: { time: at(63).t }, to: { time: at(0).t } } });
  });

  test('of two marks that would cover each other the first stays', () => {
    const { setup } = buildChartModel(withSetup([broke(line(100)), { kind: 'volume', ratio: 3, movePct: 2 }]), new Set());
    expect(setup!.marks.map(({ event }) => event.kind)).toEqual(['break']);
  });

  test('the first view starts a little before the first touch', () => {
    expect(buildChartModel(withSetup([broke(line(100))]), all).setup!.since).toBe(daily.candles.length - 1 - 90 - 18);
  });

  test('alone, the chart has the long average only when the setup is about it', () => {
    expect([...mainOverlays(withSetup([broke(line(100))]))]).toEqual(['volume']);
    expect([...mainOverlays(withSetup([{ kind: 'momentum', risePct: 40, pctFromHigh: 1 }]))]).toEqual(['volume', 'sma200d']);
  });
});

describe('levels that the reader chooses', () => {
  const level = (price: number, rest: Partial<Level> = {}): Level =>
    ({ ...daily.levels[0], id: `${price}`, kind: 'support', origin: 'auto', price, low: price - 1, high: price + 1, ...rest });
  const page = { ...daily, setup: null, levels: [level(100), level(90), level(80)], hiddenLevels: [], readout: { ...daily.readout, close: 110 } };
  const drawn = (...args: Parameters<typeof levelsToChoose>) => levelsToChoose(...args).filter((one) => one.drawn).map((one) => one.level.price);

  test('without a choice the nearest are drawn; a choice turns one off, or brings a further one', () => {
    expect(drawn(page)).toEqual([100, 90]);
    // The price of a level moves a little as days pass, and the choice still holds.
    expect(drawn(page, [{ price: 100.5, on: false }, { price: 80, on: true }])).toEqual([90, 80]);
    expect(buildChartModel(page, all, [], false, [{ price: 100, on: false }]).levels.map((one) => one.price)).toEqual([90]);
  });

  test('a level that was hidden for good is offered, and is off', () => {
    expect(levelsToChoose({ ...page, levels: [level(90)], hiddenLevels: [level(100)] }, [{ price: 100, on: true }]).map((one) => [one.level.price, one.drawn]))
      .toEqual([[100, false], [90, true]]);
  });
});

describe('the story of a stock without a setup', () => {
  const page = { ...daily, setup: null, trendLines: [], channel: null };
  const { nearestSupport, nearestResistance } = page.readout;

  test('the nearest level on each side is drawn with its distance, whatever the layers are', () => {
    const { levels } = buildChartModel(page, mainOverlays(page), [], true);
    const expected = [[nearestSupport, 'support'], [nearestResistance, 'resistance']] as const;
    expect(levels).toEqual(expected.flatMap(([next, kind]) => (next
      ? [expect.objectContaining({ price: next.price, kind, note: `${Math.abs(next.pctAway).toFixed(1)}%` })] : [])));
    expect(levels.length).toBeGreaterThan(0);
  });

  test('it has the averages and the volume, and the layers of the reader have the levels as before', () => {
    expect([...mainOverlays(page)]).toEqual(['sma200d', 'sma200w', 'ema21', 'ema9', 'volume', 'volumeProfile']);
    expect(buildChartModel(page, all).levels.every((level) => level.kind === undefined && level.note === undefined)).toBe(true);
  });

  test('a clear trend line is drawn alone, and one that is not clear stays out', () => {
    const line = { ...daily.trendLines[0], kind: 'up' as const, touches: 4, valueNow: page.readout.close * 0.97, slopePctPerMonth: 2,
      from: { t: daily.candles.at(-100)!.t, price: 50 }, to: { t: daily.candles.at(-1)!.t, price: page.readout.close * 0.97 } };
    const other = { ...line, kind: 'down' as const, touches: 3 };
    const clear = { ...page, trendLines: [other, line] };
    expect([...mainOverlays(clear)]).toContain('trendLines');
    expect(buildChartModel(clear, mainOverlays(clear), [], true).segments.map((one) => one.id)).toEqual(['trend-up']);
    expect([...mainOverlays({ ...page, trendLines: [other] })]).not.toContain('trendLines');
  });
});
