import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { sampleEarnings, samplePage } from '@/fixtures/technical/samplePage';
import { stripIsolates } from '@/src/i18n/bidi';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import type { Lang } from '@/src/i18n/lang';
import type { Setup } from '@/src/technical/setups';
import type { Timeframe } from '@/src/technical/types';
import { TechnicalView } from './TechnicalView';

const library = vi.hoisted(() => {
  const listeners: { click?: (event: unknown) => void; doubleClick?: (event: unknown) => void } = {};
  const series: { options: { color?: string }; api: unknown }[] = [];
  const removed = vi.fn();
  const created = vi.fn();
  const visible = vi.fn();
  const crosshair = vi.fn();
  return { listeners, series, removed, created, visible, crosshair };
});
vi.mock('lightweight-charts', async (original) => {
  // Every method that is not named here does nothing. jsdom has no canvas.
  const anything = (named: Record<string, unknown> = {}): unknown =>
    new Proxy(named, { get: (target, name: string) => target[name] ?? (() => undefined) });
  return {
    ...(await original<typeof import('lightweight-charts')>()),
    createSeriesMarkers: () => anything(),
    createChart: (_element: unknown, options: unknown) => {
      library.created(options);
      return anything({
        addSeries: (_type: unknown, options: { color?: string }) => {
          const api = anything({ createPriceLine: () => anything(), priceScale: () => anything() });
          library.series.push({ options, api });
          return api;
        },
        panes: () => [anything({ getHeight: () => 300 })],
        timeScale: () => anything({ setVisibleLogicalRange: library.visible }),
        subscribeClick: (listener: (event: unknown) => void) => { library.listeners.click = listener; },
        subscribeDblClick: (listener: (event: unknown) => void) => { library.listeners.doubleClick = listener; },
        setCrosshairPosition: library.crosshair,
        remove: library.removed,
      });
    },
  };
});
vi.mock('next/navigation', () => ({
  notFound: () => { throw new Error('NEXT_NOT_FOUND'); }, useParams: () => ({}), useSearchParams: () => new URLSearchParams(),
}));

let fail: Timeframe | null;
let setup: Setup | null;
let requests: string[];
beforeEach(() => {
  library.series.length = 0;
  localStorage.clear();
  localStorage.setItem('tech.view', '"all"');
  vi.clearAllMocks();
  fail = null;
  setup = null;
  requests = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    requests.push(`${init?.method ?? 'GET'} ${url}${init?.body ? ` ${init.body}` : ''}`);
    if (!url.startsWith('/api/technical')) return Response.json([]);
    if (url.includes('/earnings')) return Response.json(sampleEarnings());
    if (url.includes('/marks')) return Response.json(init?.method === 'POST' ? { id: 1 } : []);
    if (url.includes('ZZZZ')) return Response.json({}, { status: 404 });
    const timeframe = new URL(url, 'http://localhost').searchParams.get('tf') as Timeframe;
    return timeframe === fail ? Response.json({}, { status: 503 }) : Response.json({ ...samplePage('NVDA', timeframe), setup });
  }));
});
afterEach(() => vi.unstubAllGlobals());

const inLanguage = (lang: Lang, ui: ReactElement) => <LanguageProvider lang={lang}>{ui}</LanguageProvider>;
/** The element of the chart comes a moment before the effect that draws in it and listens to clicks. */
const chartReady = async () => {
  const chart = await screen.findByTestId('technical-chart');
  await waitFor(() => expect(library.visible).toHaveBeenCalled());
  return chart;
};
const openLayers = () => userEvent.click(screen.getByRole('button', { name: /^Layers/ }));
const storedLayers = () => JSON.parse(localStorage.getItem('tech.overlays.3')!) as string[];
const pageRequests = () => requests.filter((r) => r.includes('?tf='));

test('shows the stock, the warning about its prices, the chart and the figures', async () => {
  const { unmount } = render(<TechnicalView ticker="NVDA" timeframe="1d"><p>below the figures</p></TechnicalView>);
  expect(await chartReady()).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'NVDA NVIDIA' })).toBeInTheDocument();
  expect(screen.getByText('These are sample prices, not real ones.')).toBeInTheDocument();
  expect(screen.getByText('below the figures')).toBeInTheDocument();
  // The last close is in the title already, and the figures behind the picture open on request.
  expect(screen.queryByTestId('candle-figures')).not.toBeInTheDocument();
  const details = screen.getByText('Details: the figures behind the picture').closest('details')!;
  expect(details).not.toHaveAttribute('open');
  expect(within(details).getByText('EMA 9 against EMA 21')).toBeInTheDocument();
  expect(pageRequests()).toEqual(['GET /api/technical/NVDA?tf=1d&strength=5&channel=120']);
  unmount();
  expect(library.removed).toHaveBeenCalledOnce();
});

test('a switch and a new page draw on the same chart, and keep the place in it', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  await openLayers();
  await userEvent.click(screen.getByRole('button', { name: 'EMA 9' }));
  await userEvent.click(screen.getByRole('button', { name: 'Fewer' }));
  await waitFor(() => expect(pageRequests().at(-1)).toContain('strength=8'));
  expect(library.created).toHaveBeenCalledOnce();
  expect(library.visible).toHaveBeenCalledOnce();
  expect(JSON.parse(localStorage.getItem('tech.overlays.3')!)).not.toContain('ema9');
  expect(JSON.parse(localStorage.getItem('tech.settings')!)).toEqual({ pivotStrength: 8, channelBars: 120 });
});

test('a stored setting that is not offered falls back to the default', async () => {
  localStorage.setItem('tech.settings', '{"pivotStrength":4,"channelBars":60}');
  localStorage.setItem('tech.overlays.3', 'not json');
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  expect(pageRequests()).toEqual(['GET /api/technical/NVDA?tf=1d&strength=5&channel=60']);
  await openLayers();
  expect(screen.getByRole('button', { name: 'EMA 9' })).toHaveAttribute('aria-pressed', 'true');
});

test('choices made before there were earnings marks are kept, with the marks on', async () => {
  localStorage.setItem('tech.overlays.2', '["ema21","levels"]');
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  await openLayers();
  const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');
  expect(['EMA 21', 'Support and resistance', 'Earnings reports', 'EMA 9'].map(pressed)).toEqual(['true', 'true', 'true', 'false']);
});

test('a clicked candle can start a VWAP, and the page is loaded again', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  const { t } = samplePage('NVDA', '1d').candles[1200];
  const event = { time: t, point: { x: 10, y: 10 }, paneIndex: 0 };
  act(() => library.listeners.click!(event));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();   // a single click only looks at the chart
  act(() => library.listeners.doubleClick!(event));
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  act(() => library.listeners.doubleClick!(event));
  await userEvent.click(screen.getByRole('button', { name: 'Anchor VWAP here' }));
  expect(requests).toContain(`POST /api/technical/NVDA/marks {"kind":"anchor","value":${t}}`);
  await waitFor(() => expect(pageRequests()).toHaveLength(2));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('a VWAP can be started from the menu of layers, with one press on a candle', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  const { t } = samplePage('NVDA', '1d').candles[1200];
  await openLayers();
  await userEvent.click(screen.getByRole('button', { name: 'Start an Anchored VWAP' }));
  expect(screen.getByText('Press the candle where it starts')).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByText('Press the candle where it starts')).not.toBeInTheDocument();
  await openLayers();
  await userEvent.click(screen.getByRole('button', { name: 'Start an Anchored VWAP' }));
  act(() => library.listeners.click!({ time: t, point: { x: 10, y: 10 }, paneIndex: 0 }));
  await waitFor(() => expect(requests).toContain(`POST /api/technical/NVDA/marks {"kind":"anchor","value":${t}}`));
  await waitFor(() => expect(screen.queryByText('Press the candle where it starts')).not.toBeInTheDocument());
});

test('each level has its own switch, and the first one that is turned on comes alone', async () => {
  localStorage.setItem('tech.overlays.3', JSON.stringify(['ema9']));
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  await openLayers();
  await userEvent.click(screen.getByRole('button', { name: 'Choose levels' }));
  const list = screen.getByRole('list', { name: 'Support and resistance' });
  const pressed = () => within(list).getAllByRole('button').filter((one) => one.getAttribute('aria-pressed') === 'true');
  expect(within(list).getAllByRole('button').length).toBeGreaterThan(1);
  expect(pressed()).toHaveLength(0);
  await userEvent.click(within(list).getAllByRole('button')[0]);
  expect(pressed()).toEqual([within(list).getAllByRole('button')[0]]);
  expect(storedLayers()).toContain('levels');
  await userEvent.click(within(list).getAllByRole('button')[1]);
  expect(pressed()).toHaveLength(2);
  await userEvent.click(within(list).getAllByRole('button')[0]);
  expect(pressed()).toEqual([within(list).getAllByRole('button')[1]]);
  // Nothing is hidden for good by it.
  expect(requests.filter((request) => request.startsWith('POST'))).toEqual([]);
});

test('with the keyboard a candle is found, read out and chosen, and the focus comes back', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  const { candles } = samplePage('NVDA', '1d');
  const chart = screen.getByRole('slider', { name: 'Candle chart of NVDA' });
  expect(chart).toHaveAttribute('aria-valuetext', expect.stringContaining('Dec 24, 2026'));
  act(() => chart.focus());
  await userEvent.keyboard('{ArrowLeft}');
  const { t, c } = candles.at(-2)!;
  expect(chart).toHaveAttribute('aria-valuetext', expect.stringContaining(`Dec 23, 2026, Close $${c.toFixed(2)}`));
  expect(library.crosshair).toHaveBeenLastCalledWith(c, t, expect.anything());
  expect(screen.getByTestId('candle-figures')).toHaveTextContent('Dec 23, 2026');
  expect(screen.getByTestId('line-figures')).toBeInTheDocument();

  await userEvent.keyboard('{Enter}');
  expect(screen.getByRole('dialog', { name: 'Dec 23, 2026' })).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(chart).toHaveFocus();
  expect(screen.getByTestId('candle-figures')).toHaveTextContent('Dec 23, 2026');
  await userEvent.keyboard('{Enter}');
  await userEvent.click(screen.getByRole('button', { name: 'Anchor VWAP here' }));
  expect(requests).toContain(`POST /api/technical/NVDA/marks {"kind":"anchor","value":${t}}`);
});

test('leaving the chart with the keyboard takes the figures of the candle away', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  const chart = screen.getByRole('slider');
  act(() => chart.focus());
  await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
  expect(screen.getByTestId('candle-figures')).toBeInTheDocument();
  await userEvent.keyboard('{Tab}');
  expect(screen.queryByTestId('candle-figures')).not.toBeInTheDocument();
  expect(chart).toHaveAttribute('aria-valuetext', expect.stringContaining('Dec 24, 2026'));
});

test('the keys stop at the first and the last candle', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  const { candles } = samplePage('NVDA', '1d');
  const chart = screen.getByRole('slider');
  act(() => chart.focus());
  await userEvent.keyboard('{ArrowRight}');
  expect(chart).toHaveAttribute('aria-valuenow', String(candles.length));
  await userEvent.keyboard('{Home}{ArrowLeft}');
  expect(chart).toHaveAttribute('aria-valuenow', '1');
  await userEvent.keyboard('{PageDown}');
  expect(chart).toHaveAttribute('aria-valuenow', '1');
  await userEvent.keyboard('{PageUp}');
  expect(chart).toHaveAttribute('aria-valuenow', '21');
  await userEvent.keyboard('{End}');
  expect(chart).toHaveAttribute('aria-valuenow', String(candles.length));
});

test('the maker of the chart is named under it, and not over the drawing', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  expect(screen.getByRole('link', { name: /TradingView/ })).toHaveAttribute('href', 'https://www.tradingview.com/');
  expect(library.created).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ layout: expect.objectContaining({ attributionLogo: false }) }));
});

test('a click on a line hides it, and it can be brought back', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  const { t } = samplePage('NVDA', '1d').candles[1200];
  const line = library.series.findLast(({ options }) => options.color === '#a66bff')!.api;
  act(() => library.listeners.click!({ time: t, point: { x: 10, y: 10 }, paneIndex: 0, hoveredInfo: { sourceKind: 'series', series: line } }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(storedLayers()).not.toContain('ema9');
  expect(screen.getByText('EMA 9 is hidden')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Bring back' }));
  expect(storedLayers()).toContain('ema9');
  expect(screen.queryByRole('button', { name: 'Bring back' })).not.toBeInTheDocument();
});

test('a click on a level hides it for good, and bringing it back removes that mark', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  const page = samplePage('NVDA', '1d');
  const support = page.levels[1];
  act(() => library.listeners.click!({
    time: page.candles[1200].t, point: { x: 10, y: 10 }, paneIndex: 0, hoveredInfo: { sourceKind: 'series-primitive', objectId: support.id },
  }));
  await userEvent.click(await screen.findByRole('button', { name: 'Bring back' }));
  expect(requests).toContain(`POST /api/technical/NVDA/marks {"kind":"hiddenLevel","value":${support.price}}`);
  await waitFor(() => expect(requests).toContain('DELETE /api/technical/NVDA/marks?id=1'));
  expect(screen.queryByRole('button', { name: 'Bring back' })).not.toBeInTheDocument();
});

test('what stands out is said over the chart, and a click on its line hides both for good', async () => {
  const { candles } = samplePage('NVDA', '1d');
  const touches = [1150, 1200].map((i) => ({ t: candles[i].t, price: 150 }));
  setup = { group: 'nearBreakout', events: [
    { kind: 'near', side: 'above', line: { price: 150, touches, held: 100, yearExtreme: false, own: false }, pctAway: 1.2, recentPct: 4 },
  ] };
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  expect(screen.getByText(/1.2% below resistance at \$150.00/)).toBeInTheDocument();
  expect(screen.getByText(/Rises stopped there 2 times/)).toBeInTheDocument();
  setup = null;
  act(() => library.listeners.click!({
    time: candles[1200].t, point: { x: 10, y: 10 }, paneIndex: 0, hoveredInfo: { sourceKind: 'series-primitive', objectId: 'key-150' },
  }));
  expect(await screen.findByText('Resistance $150.00 is hidden')).toBeInTheDocument();
  expect(requests).toContain('POST /api/technical/NVDA/marks {"kind":"hiddenLevel","value":150}');
  expect(screen.queryByText(/below resistance at/)).not.toBeInTheDocument();
});

test('opened for its setup, the chart shows only that, and one press brings the chosen layers', async () => {
  localStorage.setItem('tech.overlays.3', JSON.stringify(['ema9']));
  const { candles } = samplePage('NVDA', '1d');
  const touches = [1150, 1200].map((i) => ({ t: candles[i].t, price: 150 }));
  setup = { group: 'nearBreakout', events: [
    { kind: 'near', side: 'above', line: { price: 150, touches, held: 100, yearExtreme: false, own: false }, pctAway: 1.2, recentPct: 4 },
  ] };
  render(<TechnicalView ticker="NVDA" timeframe="1d" focusOnSetup />);
  await chartReady();
  expect(screen.getByRole('heading', { name: 'Close to a breakout' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'What was found' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('button', { name: /^Layers/ })).not.toBeInTheDocument();
  act(() => library.listeners.click!({
    time: candles[1200].t, point: { x: 10, y: 10 }, paneIndex: 0, hoveredInfo: { sourceKind: 'series-primitive', objectId: 'key-150' },
  }));
  expect(requests.filter((request) => request.startsWith('POST'))).toEqual([]);
  await userEvent.click(screen.getByRole('button', { name: 'All layers' }));
  expect(screen.getByRole('button', { name: /^Layers/ })).toBeInTheDocument();
  expect(storedLayers()).toEqual(['ema9']);
});

test('without a setup the chart opens with the state of the stock, and the choice of view is kept', async () => {
  localStorage.removeItem('tech.view');
  const { unmount } = render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  expect(screen.getByRole('heading', { name: 'The picture now' })).toBeInTheDocument();
  expect(screen.getByText('Long trend')).toBeInTheDocument();
  expect(screen.getByText('Short term')).toBeInTheDocument();
  expect(screen.getByText(/^A close above \$.* would (pass the nearest resistance|be a new high of the year)\./)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Quick look' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('button', { name: /^Layers/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'All layers' }));
  unmount();
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  expect(await screen.findByRole('button', { name: /^Layers/ })).toBeInTheDocument();
});

test('the chart fills the screen, and Escape brings the page back', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  await userEvent.click(screen.getByRole('button', { name: 'Full screen' }));
  expect(screen.getByRole('region', { name: 'Candle chart of NVDA' })).toHaveClass('fixed');
  // A menu that is open closes first.
  await openLayers();
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('button', { name: 'Leave full screen' })).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.getByRole('region', { name: 'Candle chart of NVDA' })).not.toHaveClass('fixed');
  expect(library.created).toHaveBeenCalledOnce();
});

test('the old chart stays, without a menu, until another timeframe has loaded', async () => {
  const { rerender } = render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  const daily = samplePage('NVDA', '1d').candles[1200];
  rerender(<TechnicalView ticker="NVDA" timeframe="4h" />);
  act(() => library.listeners.click!({ time: daily.t, point: { x: 10, y: 10 }, paneIndex: 0 }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await waitFor(() => expect(library.visible).toHaveBeenCalledTimes(2));
  expect(library.created).toHaveBeenCalledOnce();
});

test('a timeframe that fails does not leave the chart of another under its name', async () => {
  const { rerender } = render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await chartReady();
  fail = '1h';
  rerender(<TechnicalView ticker="NVDA" timeframe="1h" />);
  expect(await screen.findByText('The prices could not be loaded right now.')).toBeInTheDocument();
  expect(screen.queryByTestId('technical-chart')).not.toBeInTheDocument();
  fail = null;
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await chartReady()).toBeInTheDocument();
});

test('an unknown ticker goes to the not found page', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const { Component } = await import('react');
  class Boundary extends Component<{ children: ReactElement }> {
    state = { message: '' };
    static getDerivedStateFromError = (error: Error) => ({ message: error.message });
    render = () => this.state.message || this.props.children;
  }
  render(<Boundary><TechnicalView ticker="ZZZZ" timeframe="1d" /></Boundary>);
  expect(await screen.findByText('NEXT_NOT_FOUND')).toBeInTheDocument();
});

test.each(['1d', '4h', '1h'] as const)('%s: in Hebrew no English is left, and the chart runs left to right', async (timeframe) => {
  render(inLanguage('he', <TechnicalView ticker="NVDA" timeframe={timeframe} />));
  expect(await chartReady()).toHaveAttribute('dir', 'ltr');
  await screen.findByRole('button', { name: 'הוספה למעקב' });
  await userEvent.click(screen.getByRole('button', { name: /^שכבות/ }));
  const allowed = /NVDA|NVIDIA|TradingView Lightweight Charts™, Copyright © 2025 TradingView, Inc\.|Anchored|VWAP|EMA|CCI|[RS]\d|\d[KMBx]\b/g;
  const texts = [...document.body.querySelectorAll('*')].flatMap((element) => [
    ...[...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent!),
    ...['aria-label', 'title', 'placeholder'].map((name) => element.getAttribute(name) ?? ''),
  ]);
  expect(texts.map((text) => stripIsolates(text).replace(allowed, '')).filter((text) => /[A-Za-z]/.test(text))).toEqual([]);
});
