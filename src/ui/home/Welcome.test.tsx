import { render, screen } from '@testing-library/react';
import { Welcome } from './Welcome';

const asOf = '2026-12-24T00:00:00.000Z';
afterEach(() => vi.unstubAllGlobals());

test('shows how the two indexes moved, and on which day', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([
    { id: 'sp500', value: 7012.35, change: 0.0041, asOf, trend: [1, 2] }, { id: 'nasdaq', value: 24310.9, change: -0.0102, asOf, trend: [1, 2] },
  ])));
  render(<Welcome items={[]} />);
  expect(await screen.findByText('S&P 500')).toBeInTheDocument();
  expect(screen.getByText('7,012')).toBeInTheDocument();
  expect(screen.getByText('+0.4%')).toHaveClass('text-pos');
  expect(screen.getByText('-1.0%')).toHaveClass('text-neg');
  expect(screen.getByText('Dec 24')).toBeInTheDocument();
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
