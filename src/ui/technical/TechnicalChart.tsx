'use client';

import {
  CandlestickSeries, createChart, createSeriesMarkers, HistogramSeries, LineSeries, LineStyle, TickMarkType,
  type AutoscaleInfo, type IChartApi, type ISeriesApi, type ISeriesMarkersPluginApi, type MouseEventParams, type SeriesType,
  type Time, type UTCTimestamp,
} from 'lightweight-charts';
import { useEffect, useId, useMemo, useRef, useState, type FocusEvent, type JSX, type KeyboardEvent } from 'react';
import { formatValue } from '@/src/contract/format';
import type { Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { Candle, LineId, TechnicalPageData, Timeframe } from '@/src/technical/types';
import { buildChartModel, type LevelChoice, type ModelPoint, type Pane } from './chartModel';
import { LINE_STYLE, OVERLAY_COLORS, type OverlaySwitch } from './overlays';
import { EARNINGS_ID, EarningsPrimitive } from './EarningsPrimitive';
import { LevelsPrimitive } from './LevelsPrimitive';
import { NOTHING, SetupPrimitive } from './SetupPrimitive';
import { PROFILE_ID, ProfilePrimitive } from './ProfilePrimitive';
import { formatBarTime, formatTick } from './time';

/** What the top bar and the two rows above the chart leave of the screen, so that all of it is seen at once. */
export const CHART_HEIGHT = 'h-[560px] md:h-[clamp(600px,calc(100vh-196px),1000px)]';

const FIRST_VIEW: Record<Timeframe, number> = { '1d': 250, '4h': 120, '1h': 70 };
/** Narrower than this a candle cannot be read, so a phone starts with fewer of them. */
const MIN_CANDLE_WIDTH = 3.5;
/** A setup has to be seen whole, even if its candles are thin. */
const MIN_FOCUSED_WIDTH = 1.6;
const NARROW = 640;
const PRICE_SCALE_WIDTH = 60;
const DOUBLE_CLICK = 600;    // milliseconds
const EMPTY_AT_END = 0.16;   // of the bars shown, so that volume by price does not lie under the newest candles
const STRETCH: Record<Pane, number> = { price: 8, volume: 1.5, cci: 1.5 };
/** How many candles a key moves, to the newer side. The first and last candle are the limits. */
const KEY_STEPS: Partial<Record<string, number>> = {
  ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -20, PageUp: 20, Home: -Infinity, End: Infinity,
};
const TICK_UNITS: Record<TickMarkType, Parameters<typeof formatTick>[1]> = {
  [TickMarkType.Year]: 'year', [TickMarkType.Month]: 'month', [TickMarkType.DayOfMonth]: 'day',
  [TickMarkType.Time]: 'time', [TickMarkType.TimeWithSeconds]: 'time',
};

/** Something on the chart that a click hides. id: of the level or the anchored VWAP. */
export type ChartItem = { kind: 'overlay'; id: OverlaySwitch } | { kind: 'level' | 'anchor'; id: string };

interface Drawn {
  chart: IChartApi;
  candles: ISeriesApi<'Candlestick'>;
  levels: LevelsPrimitive;
  profile: ProfilePrimitive;
  earnings: EarningsPrimitive;
  setup: SetupPrimitive;
  markers: ISeriesMarkersPluginApi<Time>;
  /** Everything a switch can remove. */
  series: Map<ISeriesApi<SeriesType>, ChartItem>;
}

/** The canvas runs left to right, which would put the day of a Hebrew date on its wrong side. */
const inDirection = (text: string, lang: Lang) => (lang === 'he' ? `\u2067${text}\u2069` : text);

/** How far from a line, in pixels, a click still meets it. A finger is less exact than a mouse. */
const reach = () => (window.matchMedia?.('(pointer: coarse)').matches ? 9 : 4);

const at = <T extends { time: number }>(points: T[]) => points as unknown as (Omit<T, 'time'> & { time: UTCTimestamp })[];
const pointsOf = (points: ModelPoint[]) => at(points);

/** A straight line with a point on each candle between its two ends, so that a tap anywhere on it finds a value. */
function onEveryCandle([from, to]: ModelPoint[], candles: Candle[]): ModelPoint[] {
  const [first, last] = [from, to].map(({ time }) => candles.findIndex((c) => c.t === time));
  if (first < 0 || last <= first) return [from, to];
  return candles.slice(first, last + 1).map(({ t }, i) => ({ time: t, value: from.value + ((to.value - from.value) * i) / (last - first) }));
}

export function TechnicalChart({ page, on, isMain = false, isFull = false, reportedAt, levelChoices, onCandlePick, onCandleMenu, onItemClick, onHover }: {
  page: TechnicalPageData;
  on: Set<OverlaySwitch>;
  /** The chart is of its story, and not of the reader's layers. With a setup the first view holds all of it, with room for the texts. */
  isMain?: boolean;
  /** It takes the height of what it stands in. */
  isFull?: boolean;
  /** When the company reported its results, in unix seconds. */
  reportedAt?: number[];
  levelChoices?: LevelChoice[];
  /** A single click on a candle, only while the reader was asked to choose one. */
  onCandlePick?: (candle: Candle) => void;
  /** A double click, a double tap or a right click on a candle. A single click only looks at the chart, so it opens nothing.
   *  point: where that was, in pixels from the top left corner of the chart. */
  onCandleMenu?: (candle: Candle, point: { x: number; y: number }) => void;
  /** A click on a line, a level, a bar of volume and so on. Such a click is not a click on a candle. Without it nothing can be hidden. */
  onItemClick?: (item: ChartItem) => void;
  onHover?: (candle: Candle | null) => void;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const hint = useId();
  const container = useRef<HTMLDivElement>(null);
  const drawn = useRef<Drawn | null>(null);
  const shown = useRef<{ candles: Candle[] | null; view: string }>({ candles: null, view: '' });
  const model = useMemo(() => buildChartModel(page, on, reportedAt, isMain, levelChoices), [page, on, reportedAt, isMain, levelChoices]);
  // Touches and events are days, so only a daily chart is about them.
  const focused = isMain && page.timeframe === '1d' && model.setup !== null;

  // The candle found with the keyboard. After a change of timeframe it is no longer there, and the last one takes its place.
  const [reached, setReached] = useState<Candle | null>(null);
  const found = reached ? page.candles.findIndex((c) => c.t === reached.t) : -1;
  const index = found < 0 ? page.candles.length - 1 : found;

  // The chart's own listeners are set once, and read the latest props from here.
  const latest = useRef({ candles: new Map<number, Candle>(), onCandlePick, onCandleMenu, onItemClick, onHover });
  const byTime = useMemo(() => new Map(page.candles.map((c) => [c.t, c])), [page]);
  useEffect(() => { latest.current = { candles: byTime, onCandlePick, onCandleMenu, onItemClick, onHover }; });

  useEffect(() => {
    const element = container.current!;
    const styles = getComputedStyle(element);
    const token = (name: string) => styles.getPropertyValue(name).trim();
    const chart = createChart(element, {
      autoSize: true,
      layout: {
        background: { color: 'transparent' }, textColor: token('--muted'), fontFamily: styles.fontFamily,
        attributionLogo: false, // It would cover the lowest pane. TechnicalView has the link under the chart.
        panes: { separatorColor: token('--panel-border'), separatorHoverColor: token('--panel-border') },
      },
      // The grid is painted over the levels, so it is see-through: a level at a round price lies exactly under a grid line.
      grid: { vertLines: { visible: false }, horzLines: { color: `${token('--text')}0c` } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.06 }, minimumWidth: PRICE_SCALE_WIDTH },
      timeScale: { borderVisible: false },
      crosshair: {
        vertLine: { color: token('--rule'), labelBackgroundColor: token('--panel-border') },
        horzLine: { color: token('--rule'), labelBackgroundColor: token('--panel-border') },
      },
      // On a phone a vertical swipe over the chart scrolls the page.
      handleScroll: { vertTouchDrag: false },
    });
    const [up, down] = [token('--candle-up'), token('--candle-down')];
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: up, wickUpColor: up, downColor: down, wickDownColor: down, borderVisible: false, priceLineVisible: false,
    });
    const profile = new ProfilePrimitive();
    candles.attachPrimitive(profile);
    const levels = new LevelsPrimitive(reach());
    candles.attachPrimitive(levels);
    const earnings = new EarningsPrimitive(reach());
    candles.attachPrimitive(earnings);
    const setup = new SetupPrimitive();
    candles.attachPrimitive(setup);
    drawn.current = { chart, candles, levels, profile, earnings, setup, markers: createSeriesMarkers(candles, []), series: new Map() };

    const candleAt = (event: MouseEventParams) => latest.current.candles.get(event.time as number) ?? null;
    const itemAt = ({ hoveredInfo }: MouseEventParams): ChartItem | null => {
      if (!latest.current.onItemClick) return null;   // nothing can be hidden now
      if (hoveredInfo?.objectId === EARNINGS_ID) return { kind: 'overlay', id: 'earnings' };
      if (hoveredInfo?.objectId === PROFILE_ID) return { kind: 'overlay', id: 'volumeProfile' };
      if (hoveredInfo?.sourceKind === 'series-primitive') {
        return typeof hoveredInfo.objectId === 'string' && hoveredInfo.objectId !== '' ? { kind: 'level', id: hoveredInfo.objectId } : null;
      }
      return (hoveredInfo?.series && drawn.current?.series.get(hoveredInfo.series)) ?? null;
    };
    // The library looks for what is under a mouse. For a finger it repeats what the mouse, or the previous tap, was over,
    // so a tap is matched here, in the same order.
    let byTouch = false;
    const onPress = (event: PointerEvent) => { byTouch = event.pointerType !== 'mouse'; };
    element.addEventListener('pointerdown', onPress, { capture: true });
    const tappedItem = ({ point, paneIndex, seriesData }: MouseEventParams): ChartItem | null => {
      if (!point || !drawn.current || !latest.current.onItemClick) return null;
      const inPrice = (paneIndex ?? 0) === 0;
      if (inPrice && earnings.hitTest(point.x, point.y)) return { kind: 'overlay', id: 'earnings' };
      const level = inPrice ? levels.hitTest(point.x, point.y) : null;
      if (level?.zOrder === 'top') return { kind: 'level', id: level.externalId };
      const bar = seriesData.get(candles) as { high: number; low: number } | undefined;
      const [top, bottom] = [bar && candles.priceToCoordinate(bar.high), bar && candles.priceToCoordinate(bar.low)];
      if (inPrice && top != null && bottom != null && point.y >= top && point.y <= bottom) return null;

      let nearest: { item: ChartItem; distance: number } | null = null;
      for (const [one, item] of drawn.current.series) {
        const value = (seriesData.get(one) as { value?: number } | undefined)?.value;
        const y = value === undefined ? null : one.priceToCoordinate(value);
        if (one.getPane().paneIndex() !== (paneIndex ?? 0) || y === null) continue;
        const distance = one.seriesType() === 'Histogram' ? Math.max(0, y - point.y) : Math.abs(y - point.y);
        if (distance <= reach() && (!nearest || distance < nearest.distance)) nearest = { item, distance };
      }
      if (nearest && (!level || nearest.distance <= level.distance!)) return nearest.item;
      if (level) return { kind: 'level', id: level.externalId };
      return inPrice && profile.hitTest(point.x, point.y) ? { kind: 'overlay', id: 'volumeProfile' } : null;
    };
    chart.subscribeCrosshairMove((event) => {
      const item = itemAt(event);
      levels.setHovered(item?.kind === 'level' ? item.id : null);
      if (item) chart.chartElement().style.cursor = 'pointer';   // the chart resets it before every move
      latest.current.onHover?.(candleAt(event));
    });
    let hidAt = -Infinity;
    chart.subscribeClick((event) => {
      const item = byTouch ? tappedItem(event) : itemAt(event);
      const candle = candleAt(event);
      if (item) {
        hidAt = Date.now();
        latest.current.onItemClick?.(item);
      } else if (candle) {
        latest.current.onCandlePick?.(candle);
      }
    });
    chart.subscribeDblClick((event) => {
      const candle = candleAt(event);
      // The first click of the two may have hidden a line, and then it was not about the candle.
      if (!candle || !event.point || latest.current.onCandlePick || Date.now() - hidAt < DOUBLE_CLICK) return;
      const above = chart.panes().slice(0, event.paneIndex ?? 0).reduce((sum, pane) => sum + pane.getHeight(), 0);
      latest.current.onCandleMenu?.(candle, { x: event.point.x, y: event.point.y + above });
    });
    const onRightClick = (event: MouseEvent) => {
      if (byTouch) return;   // holding a finger on the chart reads its figures
      const { left, top } = element.getBoundingClientRect();
      const point = { x: event.clientX - left, y: event.clientY - top };
      const candle = latest.current.candles.get(chart.timeScale().coordinateToTime(point.x) as number);
      if (!candle) return;
      event.preventDefault();
      latest.current.onCandleMenu?.(candle, point);
    };
    element.addEventListener('contextmenu', onRightClick);
    return () => {
      element.removeEventListener('pointerdown', onPress, { capture: true });
      element.removeEventListener('contextmenu', onRightClick);
      drawn.current = null;
      shown.current = { candles: null, view: '' };
      chart.remove();
    };
  }, []);

  useEffect(() => {
    if (!drawn.current) return;
    const { chart, candles, levels, profile, earnings, setup, markers, series } = drawn.current;
    const styles = getComputedStyle(container.current!);
    const color = (value: string) => value.replace(/var\((--[\w-]+)\)/, (_, name: string) => styles.getPropertyValue(name).trim());

    chart.applyOptions({
      localization: { timeFormatter: (time: Time) => inDirection(formatBarTime(time as number, page.timeframe, lang), lang) },
      timeScale: {
        timeVisible: page.timeframe !== '1d',
        tickMarkFormatter: (time: Time, type: TickMarkType) => inDirection(formatTick(time as number, TICK_UNITS[type], page.timeframe, lang), lang),
      },
    });

    for (const one of series.keys()) chart.removeSeries(one);
    series.clear();
    if (shown.current.candles !== page.candles) candles.setData(at(model.candles));

    const paneIds: Pane[] = ['price'];
    if (model.volume.length > 0) paneIds.push('volume');
    if (model.lines.some((line) => line.pane === 'cci')) paneIds.push('cci');
    // The price scale follows the candles alone. A 200-week average far from the price would press them flat.
    const byCandles = () => null;
    const quiet = { lastValueVisible: false, priceLineVisible: false, hitTestTolerance: reach() };

    if (model.volume.length > 0) {
      const volume = chart.addSeries(HistogramSeries, { ...quiet, priceFormat: { type: 'volume' } }, paneIds.indexOf('volume'));
      volume.setData(at(model.volume.map((bar) => ({ ...bar, color: color(bar.color) }))));
      volume.priceScale().applyOptions({ scaleMargins: { top: 0.1, bottom: 0 } });
      series.set(volume, { kind: 'overlay', id: 'volume' });
    }
    for (const line of model.lines) {
      const added = chart.addSeries(LineSeries, {
        ...quiet, color: color(line.color), lineWidth: line.width, crosshairMarkerVisible: false,
        lineStyle: line.dashed ? LineStyle.Dashed : LineStyle.Solid,
        ...(line.pane === 'price' && { autoscaleInfoProvider: byCandles }),
        ...(line.pane === 'volume' && { priceFormat: { type: 'volume' } }),
        ...(line.pane === 'cci' && { priceFormat: { type: 'price', precision: 0, minMove: 1 } }),
      }, paneIds.indexOf(line.pane));
      // The colour of a point is that of the line from it to the next one.
      added.setData(at(line.data.map(({ time, value, last }) => ({ time, value, ...(last && { color: 'transparent' }) }))));
      if (line.pane === 'cci') {
        for (const price of [100, -100]) {
          added.createPriceLine({ price, color: color('var(--rule)'), lineWidth: 1, lineStyle: LineStyle.Dashed, axisLabelVisible: false });
        }
      }
      // Several anchored VWAPs share a colour, so each says where it starts.
      if (line.anchor && line.anchor.anchorT >= page.candles[0].t) {
        createSeriesMarkers(added, [{
          time: line.data[0].time as UTCTimestamp, position: 'aboveBar', shape: 'circle', size: 0.6,
          color: color(line.color), text: formatTick(line.anchor.anchorT, 'day', page.timeframe, lang),
        }]);
      }
      series.set(added, line.anchor ? { kind: 'anchor', id: line.id } : { kind: 'overlay', id: LINE_STYLE[line.id as LineId].overlay });
    }
    for (const segment of model.segments) {
      const added = chart.addSeries(LineSeries, {
        ...quiet, color: color(segment.color), lineWidth: 1, crosshairMarkerVisible: false,
        lineStyle: segment.dashed ? LineStyle.Dashed : LineStyle.Solid, autoscaleInfoProvider: byCandles,
      }, 0);
      added.setData(pointsOf(onEveryCandle(segment.data, page.candles)));
      series.set(added, { kind: 'overlay', id: segment.overlay });
    }
    // On a phone the name would cover the touches. The sentence over the chart has it.
    const narrow = container.current!.clientWidth < NARROW;
    levels.setLevels(
      [...model.levels.map(({ kind, ...level }) => ({ ...level, name: !kind ? level.name : narrow ? '' : t.keyLines[kind] })), ...(model.setup?.lines ?? []).map(({ role, ...line }) => ({ ...line, name: narrow ? '' : t.keyLines[role] }))]
        .map((level) => ({ ...level, color: color(level.color) })),
      { background: color('var(--bg)'), font: `500 12px ${styles.fontFamily}` },
    );
    profile.setCandles(model.profile, { up: color('var(--candle-up)59'), down: color('var(--muted)66') });
    earnings.setMarks(model.earnings, { color: OVERLAY_COLORS.earnings, background: color('var(--bg)'), fontFamily: styles.fontFamily });
    markers.setMarkers(model.markers.map(({ time, side }) => ({
      time: time as UTCTimestamp, position: side === 'high' ? 'aboveBar' as const : 'belowBar' as const,
      shape: side === 'high' ? 'arrowDown' as const : 'arrowUp' as const, color: color('var(--text)'), size: 0.6,
    })));
    setup.setDrawing(
      model.setup ? { ...model.setup, flags: model.setup.marks.map(({ event, ...mark }) => ({ ...mark, text: inDirection(t.setupMark(event), lang) })) } : NOTHING,
      { color: color('var(--setup)'), ink: color('var(--bg)'), fontFamily: styles.fontFamily },
    );
    // A chart about the line always has it in the picture, and not only when the candles reach it.
    const prices = (focused ? model.setup?.lines ?? [] : []).map((line) => line.price);
    candles.applyOptions({ autoscaleInfoProvider: (original: () => AutoscaleInfo | null) => {
      const info = original();
      if (!info?.priceRange) return info;
      const { minValue, maxValue } = info.priceRange;
      return { ...info, priceRange: { minValue: Math.min(minValue, ...prices), maxValue: Math.max(maxValue, ...prices) } };
    } });
    // A text over the last candles needs room above them.
    const top = model.setup?.marks.some(({ side }) => side === 'above') ? 0.19 : focused ? 0.14 : 0.08;
    candles.priceScale().applyOptions({ scaleMargins: { top, bottom: focused ? 0.14 : 0.06 } });
    chart.panes().forEach((pane, i) => { if (paneIds[i]) pane.setStretchFactor(STRETCH[paneIds[i]]); });

    // Another stock or timeframe starts at its newest candles. Anything else keeps the place the reader scrolled to.
    const view = `${page.ticker}:${page.timeframe}:${focused}`;
    if (shown.current.view !== view) {
      const readable = Math.floor((container.current!.clientWidth - PRICE_SCALE_WIDTH) / (focused ? MIN_FOCUSED_WIDTH : MIN_CANDLE_WIDTH));
      const last = page.candles.length - 1;
      const wanted = focused && model.setup ? last - model.setup.since + 1 : FIRST_VIEW[page.timeframe];
      const bars = Math.min(wanted, Math.max(readable, 30), page.candles.length);
      chart.timeScale().setVisibleLogicalRange({ from: last - bars + 1, to: last + Math.ceil(bars * EMPTY_AT_END) });
    }
    shown.current = { candles: page.candles, view };
  }, [model, page, focused, lang, t]);

  function onKeyDown(event: KeyboardEvent) {
    const step = KEY_STEPS[event.key];
    if (!drawn.current || event.altKey || event.ctrlKey || event.metaKey || (step === undefined && event.key !== 'Enter')) return;
    event.preventDefault();
    const { chart, candles } = drawn.current;
    const timeOf = (candle: Candle) => candle.t as UTCTimestamp;
    if (step === undefined) {
      const candle = page.candles[index];
      if (onCandlePick) {
        onCandlePick(candle);
        return;
      }
      const [x, y] = [chart.timeScale().timeToCoordinate(timeOf(candle)), candles.priceToCoordinate(candle.c)];
      onCandleMenu?.(candle, { x: x ?? 0, y: y ?? 0 });
      return;
    }
    const next = Math.min(Math.max(index + step, 0), page.candles.length - 1);
    const candle = page.candles[next];
    const range = chart.timeScale().getVisibleLogicalRange();
    const shift = range ? Math.min(next - range.from, 0) + Math.max(next - range.to, 0) : 0;
    if (range && shift !== 0) chart.timeScale().setVisibleLogicalRange({ from: range.from + shift, to: range.to + shift });
    chart.setCrosshairPosition(candle.c, timeOf(candle), candles);
    setReached(candle);
    onHover?.(candle);
  }

  function onBlur({ relatedTarget }: FocusEvent) {
    // The candle stays marked while its menu, which opens beside the chart, has the focus.
    if (!reached || relatedTarget?.closest('[role="dialog"]')) return;
    drawn.current?.chart.clearCrosshairPosition();
    setReached(null);
    onHover?.(null);
  }

  const { t: time, c: close } = page.candles[index];
  // Time runs left to right in both languages.
  return (
    <>
      <div
        ref={container} dir="ltr" data-testid="technical-chart" className={isFull ? 'h-full' : CHART_HEIGHT}
        role="slider" tabIndex={0} aria-label={t.chartLabel(page.ticker)} aria-describedby={hint}
        aria-valuemin={1} aria-valuemax={page.candles.length} aria-valuenow={index + 1}
        aria-valuetext={`${formatBarTime(time, page.timeframe, lang)}, ${t.ohlc.close} ${formatValue(close, 'perShare', page.currency)}`}
        onKeyDown={onKeyDown} onBlur={onBlur}
      />
      <p id={hint} className="sr-only">{t.keyHint}</p>
    </>
  );
}
