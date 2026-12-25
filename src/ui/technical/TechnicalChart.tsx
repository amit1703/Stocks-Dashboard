'use client';

import {
  CandlestickSeries, createChart, createSeriesMarkers, HistogramSeries, LineSeries, LineStyle, TickMarkType,
  type AutoscaleInfo, type IChartApi, type IPriceLine, type ISeriesApi, type ISeriesMarkersPluginApi, type MouseEventParams, type SeriesType,
  type Time, type UTCTimestamp,
} from 'lightweight-charts';
import { useEffect, useMemo, useRef, type JSX } from 'react';
import type { Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { Candle, TechnicalPageData, Timeframe } from '@/src/technical/types';
import { buildChartModel, roomForLine, type ModelPoint, type Pane } from './chartModel';
import type { OverlaySwitch } from './overlays';
import { ProfilePrimitive } from './ProfilePrimitive';
import { formatBarTime, formatTick } from './time';
import { ZonesPrimitive } from './ZonesPrimitive';

/** Most of the screen, so that the candles are large and the figures above them stay in view. */
export const CHART_HEIGHT = 'h-[560px] md:h-[clamp(640px,82vh,1000px)]';

const FIRST_VIEW: Record<Timeframe, number> = { '1d': 250, '4h': 120, '1h': 70 };
/** Narrower than this a candle cannot be read, so a phone starts with fewer of them. */
const MIN_CANDLE_WIDTH = 3.5;
const PRICE_SCALE_WIDTH = 60;
const EMPTY_AT_END = 0.16;   // of the bars shown, so that volume by price does not lie under the newest candles
const STRETCH: Record<Pane, number> = { price: 8, volume: 1.5, cci: 1.5 };
const TICK_UNITS: Record<TickMarkType, Parameters<typeof formatTick>[1]> = {
  [TickMarkType.Year]: 'year', [TickMarkType.Month]: 'month', [TickMarkType.DayOfMonth]: 'day',
  [TickMarkType.Time]: 'time', [TickMarkType.TimeWithSeconds]: 'time',
};

interface Drawn {
  chart: IChartApi;
  candles: ISeriesApi<'Candlestick'>;
  zones: ZonesPrimitive;
  profile: ProfilePrimitive;
  pivots: ISeriesMarkersPluginApi<Time>;
  /** Everything a switch can remove. */
  series: ISeriesApi<SeriesType>[];
  priceLines: IPriceLine[];
}

/** The canvas runs left to right, which would put the day of a Hebrew date on its wrong side. */
const inDirection = (text: string, lang: Lang) => (lang === 'he' ? `\u2067${text}\u2069` : text);

const at = <T extends { time: number }>(points: T[]) => points as unknown as (Omit<T, 'time'> & { time: UTCTimestamp })[];
const pointsOf = (points: ModelPoint[]) => at(points);

export function TechnicalChart({ page, on, onCandleClick, onHover }: {
  page: TechnicalPageData;
  on: Set<OverlaySwitch>;
  /** point: where the candle was clicked, in pixels from the top left corner of the chart. */
  onCandleClick?: (candle: Candle, point: { x: number; y: number }) => void;
  onHover?: (candle: Candle | null) => void;
}): JSX.Element {
  const lang = useLang();
  const t = useMessages().technical.chart;
  const container = useRef<HTMLDivElement>(null);
  const drawn = useRef<Drawn | null>(null);
  const shown = useRef<{ candles: Candle[] | null; view: string }>({ candles: null, view: '' });
  const model = useMemo(() => buildChartModel(page, on), [page, on]);

  // The chart's own listeners are set once, and read the latest props from here.
  const latest = useRef({ candles: new Map<number, Candle>(), onCandleClick, onHover });
  const byTime = useMemo(() => new Map(page.candles.map((c) => [c.t, c])), [page]);
  useEffect(() => { latest.current = { candles: byTime, onCandleClick, onHover }; });

  useEffect(() => {
    const element = container.current!;
    const styles = getComputedStyle(element);
    const token = (name: string) => styles.getPropertyValue(name).trim();
    const chart = createChart(element, {
      autoSize: true,
      layout: {
        background: { color: 'transparent' }, textColor: token('--muted'), fontFamily: styles.fontFamily,
        attributionLogo: true, // The licence of the library asks for this link.
        panes: { separatorColor: token('--panel-border'), separatorHoverColor: token('--panel-border') },
      },
      grid: { vertLines: { visible: false }, horzLines: { color: token('--grid') } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.08, bottom: 0.06 }, minimumWidth: PRICE_SCALE_WIDTH },
      timeScale: { borderVisible: false },
      crosshair: {
        vertLine: { color: token('--rule'), labelBackgroundColor: token('--panel-border') },
        horzLine: { color: token('--rule'), labelBackgroundColor: token('--panel-border') },
      },
      // On a phone a vertical swipe over the chart scrolls the page.
      handleScroll: { vertTouchDrag: false },
    });
    const [up, down] = [token('--pos'), token('--neg')];
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: up, wickUpColor: up, downColor: down, wickDownColor: down, borderVisible: false, priceLineVisible: false,
    });
    const zones = new ZonesPrimitive();
    candles.attachPrimitive(zones);
    const profile = new ProfilePrimitive();
    candles.attachPrimitive(profile);
    drawn.current = { chart, candles, zones, profile, pivots: createSeriesMarkers(candles, []), series: [], priceLines: [] };

    const candleAt = (event: MouseEventParams) => latest.current.candles.get(event.time as number) ?? null;
    chart.subscribeCrosshairMove((event) => latest.current.onHover?.(candleAt(event)));
    chart.subscribeClick((event) => {
      const candle = candleAt(event);
      if (!candle || !event.point) return;
      const above = chart.panes().slice(0, event.paneIndex ?? 0).reduce((sum, pane) => sum + pane.getHeight(), 0);
      latest.current.onCandleClick?.(candle, { x: event.point.x, y: event.point.y + above });
    });
    return () => {
      drawn.current = null;
      shown.current = { candles: null, view: '' };
      chart.remove();
    };
  }, []);

  useEffect(() => {
    if (!drawn.current) return;
    const { chart, candles, zones, profile, pivots, series, priceLines } = drawn.current;
    const styles = getComputedStyle(container.current!);
    const color = (value: string) => value.replace(/var\((--[\w-]+)\)/, (_, name: string) => styles.getPropertyValue(name).trim());

    chart.applyOptions({
      localization: { timeFormatter: (time: Time) => inDirection(formatBarTime(time as number, page.timeframe, lang), lang) },
      timeScale: {
        timeVisible: page.timeframe !== '1d',
        tickMarkFormatter: (time: Time, type: TickMarkType) => inDirection(formatTick(time as number, TICK_UNITS[type], page.timeframe, lang), lang),
      },
    });

    for (const one of series.splice(0)) chart.removeSeries(one);
    for (const line of priceLines.splice(0)) candles.removePriceLine(line);
    if (shown.current.candles !== page.candles) candles.setData(at(model.candles));

    const paneIds: Pane[] = ['price'];
    if (model.volume.length > 0) paneIds.push('volume');
    if (model.lines.some((line) => line.pane === 'cci')) paneIds.push('cci');
    const withCandles = (original: () => AutoscaleInfo | null): AutoscaleInfo | null => {
      const info = original();
      const view = chart.timeScale().getVisibleLogicalRange();
      if (!info?.priceRange || !view) return info;
      const visible = page.candles.slice(Math.max(0, Math.floor(view.from)), Math.max(0, Math.ceil(view.to) + 1));
      if (visible.length === 0) return info;
      const room = roomForLine(
        { min: info.priceRange.minValue, max: info.priceRange.maxValue },
        { min: Math.min(...visible.map((c) => c.l)), max: Math.max(...visible.map((c) => c.h)) },
      );
      return room && { ...info, priceRange: { minValue: room.min, maxValue: room.max } };
    };
    const quiet = { lastValueVisible: false, priceLineVisible: false };

    if (model.volume.length > 0) {
      const volume = chart.addSeries(HistogramSeries, { ...quiet, priceFormat: { type: 'volume' } }, paneIds.indexOf('volume'));
      volume.setData(at(model.volume.map((bar) => ({ ...bar, color: color(bar.color) }))));
      volume.priceScale().applyOptions({ scaleMargins: { top: 0.1, bottom: 0 } });
      series.push(volume);
    }
    for (const line of model.lines) {
      const added = chart.addSeries(LineSeries, {
        ...quiet, color: color(line.color), lineWidth: line.width, crosshairMarkerVisible: false,
        lineStyle: line.dashed ? LineStyle.Dashed : LineStyle.Solid,
        ...(line.pane === 'price' && { autoscaleInfoProvider: withCandles }),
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
      series.push(added);
    }
    for (const segment of model.segments) {
      const added = chart.addSeries(LineSeries, {
        ...quiet, color: color(segment.color), lineWidth: 1, crosshairMarkerVisible: false,
        lineStyle: segment.dashed ? LineStyle.Dashed : LineStyle.Solid, autoscaleInfoProvider: withCandles,
      }, 0);
      added.setData(pointsOf(segment.data));
      series.push(added);
    }
    for (const line of model.priceLines) {
      priceLines.push(candles.createPriceLine({
        price: line.price, title: line.title, color: color(line.color), lineWidth: 1, axisLabelVisible: true, lineVisible: line.line,
      }));
    }
    zones.setZones(model.zones.map((zone) => ({ ...zone, color: color(zone.color) })));
    profile.setCandles(model.profile, { up: color('var(--pos)66'), down: color('var(--muted)66') });
    pivots.setMarkers(model.markers.map(({ time, side }) => ({
      time: time as UTCTimestamp, position: side === 'high' ? 'aboveBar' as const : 'belowBar' as const,
      shape: side === 'high' ? 'arrowDown' as const : 'arrowUp' as const, color: color('var(--text)'), size: 0.6,
    })));
    chart.panes().forEach((pane, i) => { if (paneIds[i]) pane.setStretchFactor(STRETCH[paneIds[i]]); });

    // Another stock or timeframe starts at its newest candles. Anything else keeps the place the reader scrolled to.
    const view = `${page.ticker}:${page.timeframe}`;
    if (shown.current.view !== view) {
      const readable = Math.floor((container.current!.clientWidth - PRICE_SCALE_WIDTH) / MIN_CANDLE_WIDTH);
      const last = page.candles.length - 1;
      const bars = Math.min(FIRST_VIEW[page.timeframe], Math.max(readable, 30), page.candles.length);
      chart.timeScale().setVisibleLogicalRange({ from: last - bars + 1, to: last + Math.ceil(bars * EMPTY_AT_END) });
    }
    shown.current = { candles: page.candles, view };
  }, [model, page, lang]);

  // Time runs left to right in both languages.
  return <div ref={container} dir="ltr" role="group" aria-label={t.chartLabel(page.ticker)} data-testid="technical-chart" className={CHART_HEIGHT} />;
}
