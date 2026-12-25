import { render, screen, within } from '@testing-library/react';
import news from '@/fixtures/news.json';
import newsAi from '@/fixtures/news-ai.json';
import { sampleInteresting } from '@/fixtures/technical/sampleInteresting';
import voices from '@/fixtures/voices.json';
import type { StockPrice, WatchlistItem } from '@/src/contract/types';
import { stripIsolates } from '@/src/i18n/bidi';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import type { NewsStory } from '@/src/news/types';
import type { Picture } from '@/src/voices/types';
import { mainPoints } from './HomeInvestors';
import { topStories } from './HomeNews';
import { topSetups } from './HomeSetups';
import { HomeView } from './HomeView';
import { biggestMoves } from './HomeWatchlist';

const price = (change: number | null, day = '24'): StockPrice =>
  ({ value: 100, change, currency: 'USD', asOf: `2026-12-${day}T00:00:00.000Z`, high52w: 300, low52w: 50, source: 'yahoo' });
const item = (ticker: string, change: number | null, report: string | null = null, day?: string): WatchlistItem =>
  ({ ticker, name: `${ticker} Corp`, price: price(change, day), priceTrend: [1, 2], nextReport: report ? { date: report, estimated: false } : null });
// The page goes by the real clock, so a near report is a few days from now.
const SOON = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const ITEMS = [item('AAA', 0.01, '2099-02-20'), item('BBB', -0.05), item('CCC', 0.02, SOON), item('DDD', 0.09, null, '23'), item('EEE', 0.0004), item('FFF', 0.03)];

const charts = sampleInteresting();
type Answers = Record<string, unknown>;
/** Answers by the start of "METHOD address"; the longest that fits wins. An address that is not listed fails. */
function serve(more: Answers = {}) {
  const answers: Answers = {
    'GET /api/market': [{ id: 'sp500', value: 7012, change: 0.004, asOf: '2026-12-24T00:00:00.000Z', trend: [7000, 7012] }],
    'GET /api/watchlist': ITEMS, 'GET /api/voices': voices, 'GET /api/news': news, 'POST /api/news': news,
    'GET /api/news/ai?lang=en': newsAi.en, 'GET /api/news/ai?lang=he': newsAi.he,
    'GET /api/technical/interesting': charts, ...more,
  };
  const mock = vi.fn(async (url: string, init?: RequestInit) => {
    const asked = `${init?.method ?? 'GET'} ${url}`;
    const key = Object.keys(answers).filter((start) => asked.startsWith(start)).sort((a, b) => b.length - a.length)[0];
    return key && answers[key] !== null ? Response.json(answers[key]) : new Response(null, { status: 500 });
  });
  vi.stubGlobal('fetch', mock);
  return mock;
}
const askedOf = (mock: ReturnType<typeof serve>) => mock.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${url}`);
beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

test('shows a few lines of every screen, and each part leads to its own', async () => {
  serve();
  render(<HomeView />);
  expect(await screen.findByText('S&P 500')).toBeInTheDocument();
  const part = (name: string) => within(screen.getByRole('region', { name }));
  await screen.findByRole('region', { name: 'Next reports' });
  const movers = part('Your watchlist');
  expect(movers.getAllByRole('listitem')).toHaveLength(3);
  expect(movers.getByRole('link', { name: /BBB/ })).toHaveAttribute('href', '/technical/BBB');
  expect(movers.getByRole('link', { name: 'Watchlist' })).toHaveAttribute('href', '/watchlist');
  expect(part('Next reports').getByRole('link', { name: /CCC/ })).toHaveAttribute('href', '/stock/CCC');
  expect(await part('Investors').findByText(/Spending on data centers/)).toBeInTheDocument();
  expect(part('Investors').getByRole('link', { name: 'All opinions' })).toHaveAttribute('href', '/investors');
  expect(await part('Charts that stand out').findAllByRole('listitem')).toHaveLength(3);
  expect(part('Charts that stand out').getByRole('link', { name: 'All charts' })).toHaveAttribute('href', '/technical');
  expect(await part('Latest headlines').findByText(/Nvidia supplier expands/)).toBeInTheDocument();
  expect(part('Latest headlines').getByRole('link', { name: 'All news' })).toHaveAttribute('href', '/news');
});

test('without a report in the coming two weeks there is no part for reports, and no sentence names a far one', async () => {
  serve({ 'GET /api/watchlist': [item('AAA', 0.01, '2099-02-20')] });
  const { container } = render(<HomeView />);
  await within(await screen.findByRole('region', { name: 'Your watchlist' })).findByText('AAA Corp');
  expect(screen.queryByRole('region', { name: 'Next reports' })).toBeNull();
  expect(container).not.toHaveTextContent(/Next report/);
});

test('asks the AI model for nothing', async () => {
  const mock = serve();
  render(<HomeView />);
  await screen.findByText(/Nvidia supplier expands/);
  await screen.findByText(/Prices from Dec 24, 2026/);
  expect(askedOf(mock).filter((one) => one.startsWith('POST'))).toEqual(['POST /api/news']);
  expect(JSON.parse(String(mock.mock.calls.find(([, init]) => init?.method === 'POST')![1]!.body))).toMatchObject({ translate: false });
});

test('while prices are on their way, the charts found so far are shown with the progress', async () => {
  serve({ 'GET /api/technical/interesting': { ...charts, waiting: 100 } });
  render(<HomeView />);
  const part = within(screen.getByRole('region', { name: 'Charts that stand out' }));
  expect(await part.findAllByRole('listitem')).toHaveLength(3);
  expect(part.getByRole('status')).toHaveTextContent(/106/);
  expect(part.getByRole('link', { name: /NVIDIA/ })).toHaveAttribute('href', '/technical/NVDA?view=setup');
});

test('only charts of the watchlist and of strong companies are shown, and one line says when there are none', async () => {
  const [first, second, third] = charts.stocks;
  const stocks = [{ ...first, own: false, strong: false }, { ...second, own: false, strong: true }, { ...third, own: true, strong: false }];
  expect(topSetups(stocks).map(({ ticker }) => ticker)).toEqual([third.ticker, second.ticker]);
  const none = 'No chart of your watchlist or of the strong companies stands out right now.';
  serve({ 'GET /api/technical/interesting': { ...charts, stocks: stocks.slice(0, 1) } });
  const { unmount } = render(<HomeView />);
  expect(await screen.findByText(none)).toBeInTheDocument();
  unmount();
  serve({ 'GET /api/technical/interesting': { ...charts, stocks: [], strongWaiting: true } });
  render(<HomeView />);
  await screen.findByText(/Nvidia supplier expands/);
  expect(screen.queryByText(none)).toBeNull();
});

test('a part that fails says so, and the others are shown', async () => {
  serve({ 'GET /api/watchlist': null, 'GET /api/voices': null, 'POST /api/news': null, 'GET /api/technical/interesting': null });
  render(<HomeView />);
  expect(await screen.findByText('The news could not be updated. Try again.')).toBeInTheDocument();
  expect(await screen.findByText('The prices could not be loaded right now.')).toBeInTheDocument();
  expect(screen.getAllByText(/Could not load your watchlist/)).toHaveLength(1);
  expect(screen.queryByRole('region', { name: 'Next reports' })).toBeNull();
  expect(screen.getByText('This could not be loaded. Try again.')).toBeInTheDocument();
  expect(screen.getByText(/Nvidia supplier expands/)).toBeInTheDocument();
});

test('is in Hebrew', async () => {
  serve();
  const { container } = render(<LanguageProvider lang="he"><HomeView /></LanguageProvider>);
  expect(screen.getByRole('heading', { level: 1, name: /טוב/ })).toBeInTheDocument();
  await screen.findByText(/מחירים מ-/);
  expect(await screen.findByText(/ההשקעה במרכזי נתונים/)).toBeInTheDocument();
  expect(stripIsolates(container.textContent!)).not.toMatch(/Watchlist|Headlines|Updating|Loading/);
});

test('the biggest moves are of the newest day, in either direction', () => {
  expect(biggestMoves(ITEMS).map(({ ticker }) => ticker)).toEqual(['BBB', 'FFF', 'CCC']);
  expect(biggestMoves(ITEMS.filter(({ ticker }) => ticker === 'EEE'))).toEqual([]);   // it would show as 0.0%
});

test('headlines leave out filings and stock-picking columns, and in Hebrew start with the translated ones', () => {
  const story = (id: string, kind: NewsStory['kind'] = 'article') => ({ id, kind }) as NewsStory;
  const stories = [story('a', 'filing'), story('b'), story('c'), story('d'), story('e'), { ...story('f'), weak: true as const }];
  const ids = (translations: Parameters<typeof topStories>[1]) => topStories(stories, translations).map(({ id }) => id);
  expect(ids({})).toEqual(['b', 'c', 'd']);
  expect(ids({ d: { title: '', summary: '' }, e: { title: '', summary: '' }, f: { title: '', summary: '' } })).toEqual(['d', 'e', 'b']);
});

test('without agreement or difference, the investors part says what each one expects', () => {
  const picture = voices.picture as unknown as Picture;
  expect(mainPoints(picture).map(({ kind }) => kind)).toEqual(['agree', 'disagree']);
  const alone = mainPoints({ ...picture, agree: [], disagree: [] });
  expect(alone).toHaveLength(2);
  expect(alone[0].text.en).toBe('A rate cut in the spring would help growth stocks.');
});
