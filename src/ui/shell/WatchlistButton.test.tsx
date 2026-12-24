import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WatchlistButton } from './WatchlistButton';

const fetchMock = vi.fn();

function serve(tickers: string[], writeStatus = 204) {
  fetchMock.mockReset().mockImplementation(async (_url: string, init?: RequestInit) =>
    init?.method
      ? new Response(null, { status: writeStatus })
      : Response.json(tickers.map((ticker) => ({ ticker, name: ticker, price: null, revenueGrowthYoY: null }))));
}
beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => vi.unstubAllGlobals());

test('adds a company that is not in the watchlist', async () => {
  serve([]);
  render(<WatchlistButton ticker="NVDA" />);
  await userEvent.click(await screen.findByRole('button', { name: 'Add to watchlist' }));
  expect(await screen.findByRole('button', { name: 'In watchlist' })).toBeInTheDocument();
  const [url, init] = fetchMock.mock.lastCall!;
  expect(url).toBe('/api/watchlist');
  expect(init.method).toBe('POST');
  expect(JSON.parse(init.body)).toEqual({ ticker: 'NVDA' });
});

test('removes a company that is already in the watchlist', async () => {
  serve(['NVDA']);
  render(<WatchlistButton ticker="NVDA" />);
  await userEvent.click(await screen.findByRole('button', { name: 'In watchlist' }));
  expect(await screen.findByRole('button', { name: 'Add to watchlist' })).toBeInTheDocument();
  expect(fetchMock).toHaveBeenLastCalledWith('/api/watchlist?ticker=NVDA', { method: 'DELETE' });
});

test('a failed change leaves the button as it was and says so', async () => {
  serve([], 500);
  render(<WatchlistButton ticker="NVDA" />);
  await userEvent.click(await screen.findByRole('button', { name: 'Add to watchlist' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not update the watchlist.');
  expect(screen.getByRole('button', { name: 'Add to watchlist' })).toBeEnabled();
});
