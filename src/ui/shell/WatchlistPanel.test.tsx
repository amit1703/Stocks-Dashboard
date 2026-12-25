import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WatchlistItem } from '@/src/contract/types';
import { WatchlistPanel } from './WatchlistPanel';

const EMPTY = 'Your watchlist is empty. Search for a company to add it.';
const ITEMS: WatchlistItem[] = [
  { ticker: 'NVDA', name: 'NVIDIA Corp', price: 212.4, priceAsOf: '2026-12-23T21:00:00.000Z', revenueGrowthYoY: 1.03 },
  { ticker: 'SNOW', name: 'Snowflake Inc', price: null, revenueGrowthYoY: -0.05 },
];
const fetchMock = vi.fn();

function serve(items: WatchlistItem[], deleteStatus = 204) {
  fetchMock.mockReset().mockImplementation(async (_url: string, init?: RequestInit) =>
    init?.method === 'DELETE' ? new Response(null, { status: deleteStatus }) : Response.json(items));
}
beforeEach(() => vi.stubGlobal('fetch', fetchMock));
afterEach(() => vi.unstubAllGlobals());

test('an empty list shows the empty state', async () => {
  serve([]);
  render(<WatchlistPanel />);
  expect(await screen.findByText(EMPTY)).toBeInTheDocument();
});

test('a row shows ticker, name, price and coloured growth, and links to both screens of the stock', async () => {
  serve(ITEMS);
  render(<WatchlistPanel />);
  const nvda = (await screen.findByText('NVIDIA Corp')).closest('li')!;
  expect(within(nvda).getByRole('link', { name: /NVIDIA Corp/ })).toHaveAttribute('href', '/stock/NVDA');
  expect(within(nvda).getByRole('link', { name: 'Fundamentals NVDA' })).toHaveAttribute('href', '/stock/NVDA');
  expect(within(nvda).getByRole('link', { name: 'Technical NVDA' })).toHaveAttribute('href', '/technical/NVDA');
  expect(within(nvda).getByText('$212.40')).toBeInTheDocument();
  expect(within(nvda).getByText('Dec 23')).toBeInTheDocument();
  expect(within(nvda).getByText('+103.0%')).toHaveClass('text-pos');
  const snow = screen.getByText('Snowflake Inc').closest('li')!;
  expect(within(snow).getByText('—')).toBeInTheDocument();
  expect(within(snow).getByText('-5.0%')).toHaveClass('text-neg');
});

test('remove deletes the company and takes its row away', async () => {
  serve(ITEMS);
  render(<WatchlistPanel />);
  await userEvent.click(await screen.findByRole('button', { name: 'Remove NVDA from watchlist' }));
  await waitFor(() => expect(screen.queryByText('NVIDIA Corp')).not.toBeInTheDocument());
  expect(fetchMock).toHaveBeenLastCalledWith('/api/watchlist?ticker=NVDA', { method: 'DELETE' });
  expect(screen.getByText('Snowflake Inc')).toBeInTheDocument();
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
