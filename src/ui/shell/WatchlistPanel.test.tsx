import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { sampleInteresting } from '@/fixtures/technical/sampleInteresting';
import type { StockPrice, WatchlistItem } from '@/src/contract/types';
import { MESSAGES } from '@/src/i18n/messages';
import { addTicker } from './watchlistApi';
import { WatchlistPanel } from './WatchlistPanel';

const EMPTY = 'Your watchlist is empty. Search for a company to add it.';
const price = (value: number, change: number, day = '24'): StockPrice =>
  ({ value, change, currency: 'USD', asOf: `2026-12-${day}T00:00:00.000Z`, high52w: 300, low52w: 50, source: 'yahoo' });
const ITEMS: WatchlistItem[] = [
  { ticker: 'NVDA', name: 'NVIDIA Corp', price: price(212.4, -0.012), priceTrend: [200, 215, 212.4], nextReport: { date: '2027-02-24', estimated: true } },
  { ticker: 'SNOW', name: 'Snowflake Inc', price: null, priceTrend: [], nextReport: null },
  { ticker: 'AMD', name: 'Advanced Micro Devices', price: price(241.1, 0.034, '23'), priceTrend: [230, 241.1], nextReport: { date: '2027-02-02', estimated: false } },
];
const fetchMock = vi.fn();

function serve(items: WatchlistItem[], deleteStatus = 204) {
  fetchMock.mockReset().mockImplementation(async (_url: string, init?: RequestInit) =>
    init?.method === 'DELETE' ? new Response(null, { status: deleteStatus }) : Response.json(items));
}
beforeEach(() => { localStorage.clear(); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => vi.unstubAllGlobals());

test('an empty list shows the empty state', async () => {
  serve([]);
  render(<WatchlistPanel />);
  expect(await screen.findByText(EMPTY)).toBeInTheDocument();
});

test('the largest words say how many are followed and how they moved on the newest day, and the name of the screen is small above them', async () => {
  serve(ITEMS);
  render(<WatchlistPanel />);
  // AMD's price is of an older day, so it is not counted among those that moved.
  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('3 stocks in your watchlist. 1 fell on the last trading day.');
  expect(screen.getByText('1 fell')).toHaveClass('text-neg');
  expect(screen.getByRole('status')).toHaveTextContent('Prices from Dec 24.');
});

test('an empty list and a list that did not load keep the name of the screen as the title', async () => {
  serve([]);
  const { unmount } = render(<WatchlistPanel />);
  await screen.findByText(EMPTY);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Watchlist');
  unmount();
  localStorage.clear();
  fetchMock.mockReset().mockImplementation(async () => new Response(null, { status: 500 }));
  render(<WatchlistPanel />);
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Watchlist');
});

test.each([
  [1, 1, 0, 'מניה אחת במעקב. אחת עלתה ביום המסחר האחרון.'], [9, 6, 3, '9 מניות במעקב. 6 עלו ו-3 ירדו ביום המסחר האחרון.'],
  [4, 2, 1, '4 מניות במעקב. 2 עלו ואחת ירדה ביום המסחר האחרון.'], [2, 0, 0, '2 מניות במעקב.'],
])('the title in Hebrew: %i followed, %i up, %i down', (count, up, down, sentence) => {
  expect(MESSAGES.he.watchlistTitle(count, up, down, false).map(({ text }) => text).join('')).toBe(sentence);
});

const row = (name: string) => screen.getByText(name).closest('li')!;
const order = () => screen.getAllByRole('listitem').map((li) => within(li).getByText(/^[A-Z]{3,4}$/).textContent);

test('a row shows price, daily change, price line and next report, and links to both screens', async () => {
  serve(ITEMS);
  render(<WatchlistPanel />);
  await screen.findByText('NVIDIA Corp');
  const nvda = within(row('NVIDIA Corp'));
  expect(nvda.getAllByRole('link')).toHaveLength(2);   // the name is not a third one, to the same place as the first
  expect(nvda.getByRole('link', { name: 'Fundamentals NVDA' })).toHaveAttribute('href', '/stock/NVDA');
  expect(nvda.getByRole('link', { name: 'Technical NVDA' })).toHaveAttribute('href', '/technical/NVDA');
  expect(nvda.getByText('$212.40')).toBeInTheDocument();
  expect(nvda.getByText('-1.2%')).toHaveClass('text-neg');
  expect(nvda.getByRole('img', { name: 'Price over the last three months' })).toBeInTheDocument();
  expect(nvda.getByText('Next report around Feb 24')).toBeInTheDocument();
  expect(within(row('Advanced Micro Devices')).getByText('+3.4%')).toHaveClass('text-pos');
  expect(within(row('Advanced Micro Devices')).getByText('Next report Feb 2')).toBeInTheDocument();
  const snow = within(row('Snowflake Inc'));
  expect(snow.getByText('—')).toBeInTheDocument();
  expect(snow.queryByText(/Next report/)).toBeNull();
});

test('a stock whose chart stands out now says so, and leads to that chart', async () => {
  const [found] = sampleInteresting().stocks;
  serve(ITEMS);
  fetchMock.mockImplementation(async (url: string) => Response.json(url.startsWith('/api/technical/interesting')
    ? { ...sampleInteresting(), stocks: [{ ...found, ticker: 'AMD', own: true, group: 'nearBreakout' }, { ...found, ticker: 'NVDA', own: false }] } : ITEMS));
  render(<WatchlistPanel />);
  expect(await screen.findByRole('link', { name: 'Close to a breakout' })).toHaveAttribute('href', '/technical/AMD?view=setup');
  expect(within(row('NVIDIA Corp')).getAllByRole('link')).toHaveLength(2);
  // Stored prices alone, so that opening the list does not load those of every large stock.
  expect(fetchMock.mock.calls.map(([url]) => url).filter((url) => url.includes('interesting'))).toEqual(['/api/technical/interesting?strength=5&stored=1']);
});

test('the day of the prices stands once above the list, and in a row only where it is older', async () => {
  serve(ITEMS);
  render(<WatchlistPanel />);
  expect(await screen.findByText('Prices from Dec 24.')).toBeInTheDocument();
  expect(within(row('Advanced Micro Devices')).getByText('from Dec 23')).toBeInTheDocument();
  expect(within(row('NVIDIA Corp')).queryByText(/^from /)).toBeNull();
});

test('the stored list shows at once, and the new prices replace it', async () => {
  let answer: (response: Response) => void = () => {};
  serve(ITEMS);
  fetchMock.mockImplementation((url: string) => (url.includes('refresh=1')
    ? new Promise<Response>((resolve) => { answer = resolve; }) : Promise.resolve(Response.json(ITEMS))));
  render(<WatchlistPanel />);
  expect(await screen.findByText('$212.40')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Updating prices…');
  answer(Response.json([{ ...ITEMS[0], price: price(220, 0.02) }]));
  expect(await screen.findByText('$220.00')).toBeInTheDocument();
  expect(screen.queryByText('Updating prices…')).toBeNull();
});

test('when the update fails the stored list stays, and says so', async () => {
  fetchMock.mockReset().mockImplementation(async (url: string) => (url.includes('refresh=1') ? new Response(null, { status: 500 }) : Response.json(ITEMS)));
  render(<WatchlistPanel />);
  expect(await screen.findByText('The prices could not be updated.')).toBeInTheDocument();
  expect(screen.getByText('$212.40')).toBeInTheDocument();
});

test('sorts by daily change and by next report, with the unknown last, and remembers it', async () => {
  serve(ITEMS);
  const { unmount } = render(<WatchlistPanel />);
  await screen.findByText('NVIDIA Corp');
  expect(order()).toEqual(['NVDA', 'SNOW', 'AMD']);
  await userEvent.click(screen.getByRole('button', { name: 'Next report' }));
  expect(order()).toEqual(['AMD', 'NVDA', 'SNOW']);
  await userEvent.click(screen.getByRole('button', { name: 'Daily change' }));
  expect(order()).toEqual(['AMD', 'NVDA', 'SNOW']);
  expect(screen.queryByRole('button', { name: 'Change order' })).toBeNull();
  unmount();
  render(<WatchlistPanel />);
  await screen.findByText('NVIDIA Corp');
  expect(order()).toEqual(['AMD', 'NVDA', 'SNOW']);
});

test('my order can be changed, and is saved', async () => {
  serve(ITEMS);
  render(<WatchlistPanel />);
  await screen.findByText('NVIDIA Corp');
  expect(screen.queryByRole('button', { name: 'Move AMD up' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Change order' }));
  expect(screen.getByRole('button', { name: 'Move NVDA up' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Move AMD up' }));
  expect(order()).toEqual(['NVDA', 'AMD', 'SNOW']);
  expect(fetchMock).toHaveBeenLastCalledWith('/api/watchlist', expect.objectContaining({ method: 'PUT', body: '{"tickers":["NVDA","AMD","SNOW"]}' }));
});

test('remove deletes the company and takes its row away', async () => {
  serve(ITEMS);
  render(<WatchlistPanel />);
  await userEvent.click(await screen.findByRole('button', { name: 'Remove NVDA from watchlist' }));
  await waitFor(() => expect(screen.queryByText('NVIDIA Corp')).not.toBeInTheDocument());
  expect(fetchMock).toHaveBeenLastCalledWith('/api/watchlist?ticker=NVDA', { method: 'DELETE' });
  expect(screen.getByText('Snowflake Inc')).toBeInTheDocument();
});

test('a company added elsewhere on the page appears', async () => {
  serve(ITEMS.slice(0, 1));
  render(<WatchlistPanel />);
  await screen.findByText('NVIDIA Corp');
  serve(ITEMS);
  await act(() => addTicker('SNOW'));
  expect(await screen.findByText('Snowflake Inc')).toBeInTheDocument();
});

test('a failed removal keeps the row and says so', async () => {
  serve(ITEMS, 500);
  render(<WatchlistPanel />);
  await userEvent.click(await screen.findByRole('button', { name: 'Remove NVDA from watchlist' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not remove NVDA. Try again.');
  expect(screen.getByText('NVIDIA Corp')).toBeInTheDocument();
});

test('a failed load does not look like an empty watchlist', async () => {
  fetchMock.mockReset().mockRejectedValue(new TypeError('offline'));
  render(<WatchlistPanel />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your watchlist.');
  expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
});
