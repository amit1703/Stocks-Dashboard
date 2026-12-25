import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { Welcome } from './Welcome';

const asOf = '2026-12-24T00:00:00.000Z';
const noMarket = () => vi.stubGlobal('fetch', vi.fn(async () => Response.json([])));
afterEach(() => vi.unstubAllGlobals());

test('the greeting is the title, with the day under it and no sentence about the watchlist', async () => {
  noMarket();
  render(<Welcome />);
  const title = await screen.findByRole('heading', { level: 1 });
  expect(title).toHaveTextContent(/^Good (morning|afternoon|evening)$/);
  expect(title.nextElementSibling).toHaveTextContent(/^\w+, \w+ \d+$/);
  expect(title.parentElement).not.toHaveClass('invisible');
  expect(screen.queryByText(/watchlist/i)).toBeNull();
});

test('the server does not know the clock of the reader, so the line holds its place hidden until the page does', () => {
  expect(renderToString(<Welcome />)).toMatch(/<div class="invisible"><h1/);
});

test('shows how the two indexes moved, and on which day', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([
    { id: 'sp500', value: 7012.35, change: 0.0041, asOf, trend: [1, 2] }, { id: 'nasdaq', value: 24310.9, change: -0.0102, asOf, trend: [1, 2] },
  ])));
  render(<Welcome />);
  expect(await screen.findByText('S&P 500')).toBeInTheDocument();
  expect(screen.getByText('7,012')).toBeInTheDocument();
  expect(screen.getByText('+0.4%')).toHaveClass('text-pos');
  expect(screen.getByText('-1.0%')).toHaveClass('text-neg');
  expect(screen.getByRole('heading', { level: 1 }).nextElementSibling).toHaveTextContent(/ · Prices from Dec 24\.$/);
});

test.each([
  ['the prices are missing', async () => Response.json([])],
  ['the server fails', async () => new Response(null, { status: 500 })],
  ['there is no connection', async () => { throw new TypeError('offline'); }],
])('says so when %s', async (_name, answer) => {
  vi.stubGlobal('fetch', vi.fn(answer));
  render(<Welcome />);
  expect(await screen.findByText('The state of the market is not available right now.')).toBeInTheDocument();
});
