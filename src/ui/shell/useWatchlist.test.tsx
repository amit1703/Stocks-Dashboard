import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useWatchlist } from './useWatchlist';
import { WatchlistToggle } from './WatchlistToggle';

const fetchMock = vi.fn();
let status: number;
beforeEach(() => {
  status = 204;
  fetchMock.mockReset().mockImplementation(async (_url: string, init?: RequestInit) =>
    (init?.method ? new Response(null, { status }) : Response.json(['NVDA'])));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

function List({ tickers, active }: { tickers: string[]; active?: boolean }) {
  const watchlist = useWatchlist(active);
  return tickers.map((ticker) => <WatchlistToggle key={ticker} ticker={ticker} watchlist={watchlist} />);
}

test('a stock in the watchlist is marked, and another one can be added, with one request for the whole list', async () => {
  render(<List tickers={['NVDA', 'AMD']} />);
  expect(await screen.findByRole('button', { name: 'Remove NVDA from watchlist' })).toHaveAttribute('aria-pressed', 'true');
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/watchlist/tickers', undefined);
  await userEvent.click(screen.getByRole('button', { name: 'Add AMD to watchlist' }));
  expect(await screen.findByRole('button', { name: 'Remove AMD from watchlist' })).toBeInTheDocument();
  expect(fetchMock).toHaveBeenLastCalledWith('/api/watchlist', expect.objectContaining({ method: 'POST', body: '{"ticker":"AMD"}' }));
});

test('a marked stock can be taken off', async () => {
  render(<List tickers={['NVDA']} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Remove NVDA from watchlist' }));
  expect(await screen.findByRole('button', { name: 'Add NVDA to watchlist' })).toBeInTheDocument();
  expect(fetchMock).toHaveBeenLastCalledWith('/api/watchlist?ticker=NVDA', { method: 'DELETE' });
});

test('a change in one place shows in the others', async () => {
  render(<><List tickers={['AMD']} /><List tickers={['AMD']} /></>);
  await userEvent.click((await screen.findAllByRole('button', { name: 'Add AMD to watchlist' }))[0]);
  expect(await screen.findAllByRole('button', { name: 'Remove AMD from watchlist' })).toHaveLength(2);
});

test('a failed change says so and can be tried again', async () => {
  status = 500;
  render(<List tickers={['AMD', 'TSM']} />);
  await userEvent.click(await screen.findByRole('button', { name: 'Add AMD to watchlist' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not update the watchlist. Try again.');
  status = 204;
  await userEvent.click(screen.getByRole('button', { name: 'Add AMD to watchlist' }));
  expect(await screen.findByRole('button', { name: 'Remove AMD from watchlist' })).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('nothing is asked or shown before it is needed', () => {
  render(<List tickers={['AMD']} active={false} />);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
