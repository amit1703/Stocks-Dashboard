import { render, screen } from '@testing-library/react';
import { loadSamplePage } from '@/fixtures';
import { CompanyHeader } from './CompanyHeader';

beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => Response.json([]))));
afterEach(() => vi.unstubAllGlobals());

test('shows the company, and its price with the date', async () => {
  const page = loadSamplePage('NVDA')!;
  page.price = { ...page.price!, value: 212.4, change: 0.012, asOf: '2026-12-23T00:00:00.000Z' };
  render(<CompanyHeader page={page} />);
  expect(screen.getByRole('heading', { name: 'NVDA NVIDIA Corp' })).toBeInTheDocument();
  expect(screen.getByText('$212.40')).toBeInTheDocument();
  expect(screen.getByTitle("Change on the day")).toHaveTextContent('+1.2%');
  expect(screen.getByText('Price as of Dec 23, 2026')).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Add to watchlist' })).toBeEnabled();
});

test('a missing price shows as missing', async () => {
  render(<CompanyHeader page={{ ...loadSamplePage('NVDA')!, price: null }} />);
  expect(screen.getByText('Price not available')).toBeInTheDocument();
  expect(screen.queryByText(/Price as of/)).not.toBeInTheDocument();
  await screen.findByRole('button', { name: 'Add to watchlist' });
});
