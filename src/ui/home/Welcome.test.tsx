import { render, screen } from '@testing-library/react';
import type { WatchlistItem } from '@/src/contract/types';
import { Welcome } from './Welcome';

const asOf = '2026-12-24T00:00:00.000Z';
const item = (ticker: string, change: number): WatchlistItem => ({
  ticker, name: `${ticker} Corp`, priceTrend: [1, 2], nextReport: null,
  price: { value: 100, change, currency: 'USD', asOf, high52w: 300, low52w: 50, source: 'yahoo' },
});
const GREETING = /^Good (morning|afternoon|evening)$/;
const noMarket = () => vi.stubGlobal('fetch', vi.fn(async () => Response.json([])));
afterEach(() => vi.unstubAllGlobals());

test('the largest words are what happened in the watchlist, and the greeting stands above them with the day', async () => {
  noMarket();
  render(<Welcome items={[item('AAA', 0.02), item('BBB', -0.01), item('CCC', 0.03)]} />);
  const title = await screen.findByRole('heading', { level: 1 });
  expect(title).toHaveTextContent('In your watchlist 2 rose and 1 fell on the last trading day.');
  expect(screen.getByText('2 rose')).toHaveClass('text-pos');
  expect(screen.getByText('1 fell')).toHaveClass('text-neg');
  expect(title.previousElementSibling).toHaveTextContent(/ · Good (morning|afternoon|evening)$/);
});

test('with nothing to say about the watchlist, the greeting is the title and the day stands alone above it', async () => {
  noMarket();
  render(<Welcome items={[]} />);
  const title = await screen.findByRole('heading', { level: 1 });
  expect(title).toHaveTextContent(GREETING);
  expect(title.previousElementSibling).not.toHaveTextContent(/Good/);
});

test('the words wait for the watchlist, so that one title does not replace another before the eyes', async () => {
  noMarket();
  const { rerender } = render(<Welcome items={[]} ready={false} />);
  const title = await screen.findByRole('heading', { level: 1 });
  expect(title.parentElement).toHaveClass('invisible');
  rerender(<Welcome items={[item('AAA', 0.02)]} ready />);
  expect(title.parentElement).not.toHaveClass('invisible');
  expect(title).toHaveTextContent('In your watchlist 1 rose on the last trading day.');
});

test('shows how the two indexes moved, and on which day', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([
    { id: 'sp500', value: 7012.35, change: 0.0041, asOf, trend: [1, 2] }, { id: 'nasdaq', value: 24310.9, change: -0.0102, asOf, trend: [1, 2] },
  ])));
  render(<Welcome items={[]} />);
  expect(await screen.findByText('S&P 500')).toBeInTheDocument();
  expect(screen.getByText('7,012')).toBeInTheDocument();
  expect(screen.getByText('+0.4%')).toHaveClass('text-pos');
  expect(screen.getByText('-1.0%')).toHaveClass('text-neg');
  expect(screen.getByText('Prices from Dec 24.')).toBeInTheDocument();
});

test.each([
  ['the prices are missing', async () => Response.json([])],
  ['the server fails', async () => new Response(null, { status: 500 })],
  ['there is no connection', async () => { throw new TypeError('offline'); }],
])('says so when %s', async (_name, answer) => {
  vi.stubGlobal('fetch', vi.fn(answer));
  render(<Welcome items={[]} />);
  expect(await screen.findByText('The state of the market is not available right now.')).toBeInTheDocument();
});
