import { act, render, screen, waitFor } from '@testing-library/react';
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
  const listeners: { click?: (event: unknown) => void } = {};
  const series: { options: { color?: string }; api: unknown }[] = [];
  const removed = vi.fn();
  const created = vi.fn();
  const visible = vi.fn();
  return { listeners, series, removed, created, visible };
});
vi.mock('lightweight-charts', async (original) => {
  // Every method that is not named here does nothing. jsdom has no canvas.
  const anything = (named: Record<string, unknown> = {}): unknown =>
    new Proxy(named, { get: (target, name: string) => target[name] ?? (() => undefined) });
  return {
    ...(await original<typeof import('lightweight-charts')>()),
    createSeriesMarkers: () => anything(),
    createChart: () => {
      library.created();
      return anything({
        addSeries: (_type: unknown, options: { color?: string }) => {
          const api = anything({ createPriceLine: () => anything(), priceScale: () => anything() });
          library.series.push({ options, api });
          return api;
        },
        panes: () => [anything({ getHeight: () => 300 })],
        timeScale: () => anything({ setVisibleLogicalRange: library.visible }),
        subscribeClick: (listener: (event: unknown) => void) => { library.listeners.click = listener; },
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
const openLayers = () => userEvent.click(screen.getByRole('button', { name: /^Layers/ }));
const storedLayers = () => JSON.parse(localStorage.getItem('tech.overlays.3')!) as string[];
const pageRequests = () => requests.filter((r) => r.includes('?tf='));

test('shows the stock, the warning about its prices, the chart and the figures', async () => {
  const { unmount } = render(<TechnicalView ticker="NVDA" timeframe="1d"><p>below the figures</p></TechnicalView>);
  expect(await screen.findByTestId('technical-chart')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'NVDA NVIDIA Corp' })).toBeInTheDocument();
  expect(screen.getByText('These are sample prices, not real ones.')).toBeInTheDocument();
  expect(screen.getByText('below the figures')).toBeInTheDocument();
  expect(pageRequests()).toEqual(['GET /api/technical/NVDA?tf=1d&strength=5&channel=120']);
  unmount();
  expect(library.removed).toHaveBeenCalledOnce();
});

test('a switch and a new page draw on the same chart, and keep the place in it', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await screen.findByTestId('technical-chart');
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
  await screen.findByTestId('technical-chart');
  expect(pageRequests()).toEqual(['GET /api/technical/NVDA?tf=1d&strength=5&channel=60']);
  await openLayers();
  expect(screen.getByRole('button', { name: 'EMA 9' })).toHaveAttribute('aria-pressed', 'true');
});

test('choices made before there were earnings marks are kept, with the marks on', async () => {
  localStorage.setItem('tech.overlays.2', '["ema21","levels"]');
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await screen.findByTestId('technical-chart');
  await openLayers();
  const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');
  expect(['EMA 21', 'Support and resistance', 'Earnings reports', 'EMA 9'].map(pressed)).toEqual(['true', 'true', 'true', 'false']);
});

test('a clicked candle can start a VWAP, and the page is loaded again', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await screen.findByTestId('technical-chart');
  const { t } = samplePage('NVDA', '1d').candles[1200];
  act(() => library.listeners.click!({ time: t, point: { x: 10, y: 10 }, paneIndex: 0 }));
  await userEvent.click(screen.getByRole('button', { name: 'Anchor VWAP here' }));
  expect(requests).toContain(`POST /api/technical/NVDA/marks {"kind":"anchor","value":${t}}`);
  await waitFor(() => expect(pageRequests()).toHaveLength(2));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('a click on a line hides it, and it can be brought back', async () => {
  render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await screen.findByTestId('technical-chart');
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
  await screen.findByTestId('technical-chart');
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
  await screen.findByTestId('technical-chart');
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

test('the old chart stays, without a menu, until another timeframe has loaded', async () => {
  const { rerender } = render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await screen.findByTestId('technical-chart');
  const daily = samplePage('NVDA', '1d').candles[1200];
  rerender(<TechnicalView ticker="NVDA" timeframe="4h" />);
  act(() => library.listeners.click!({ time: daily.t, point: { x: 10, y: 10 }, paneIndex: 0 }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  await waitFor(() => expect(library.visible).toHaveBeenCalledTimes(2));
  expect(library.created).toHaveBeenCalledOnce();
});

test('a timeframe that fails does not leave the chart of another under its name', async () => {
  const { rerender } = render(<TechnicalView ticker="NVDA" timeframe="1d" />);
  await screen.findByTestId('technical-chart');
  fail = '1h';
  rerender(<TechnicalView ticker="NVDA" timeframe="1h" />);
  expect(await screen.findByText('The prices could not be loaded right now.')).toBeInTheDocument();
  expect(screen.queryByTestId('technical-chart')).not.toBeInTheDocument();
  fail = null;
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByTestId('technical-chart')).toBeInTheDocument();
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
  expect(await screen.findByTestId('technical-chart')).toHaveAttribute('dir', 'ltr');
  await screen.findByRole('button', { name: 'הוספה למעקב' });
  await userEvent.click(screen.getByRole('button', { name: /^שכבות/ }));
  const allowed = /NVDA|NVIDIA Corp|Anchored|VWAP|EMA|CCI|[RS]\d|\d[KMBx]\b/g;
  const texts = [...document.body.querySelectorAll('*')].flatMap((element) => [
    ...[...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent!),
    ...['aria-label', 'title', 'placeholder'].map((name) => element.getAttribute(name) ?? ''),
  ]);
  expect(texts.map((text) => stripIsolates(text).replace(allowed, '')).filter((text) => /[A-Za-z]/.test(text))).toEqual([]);
});
