import { render, screen } from '@testing-library/react';
import { loadSamplePage } from '@/fixtures';
import { CompanyHeader } from './CompanyHeader';

beforeEach(() => vi.stubGlobal('fetch', vi.fn(async () => Response.json([]))));
afterEach(() => vi.unstubAllGlobals());

test('shows the company, its price with the date, and the latest quarter', async () => {
  const page = loadSamplePage('NVDA')!;
  page.price = { value: 212.4, currency: 'USD', asOf: '2026-12-23T21:00:00.000Z', source: 'finnhub' };
  render(<CompanyHeader page={page} />);
  expect(screen.getByRole('heading', { name: 'NVDA NVIDIA Corp' })).toBeInTheDocument();
  expect(screen.getByText('$212.40')).toBeInTheDocument();
  expect(screen.getByText('Price as of Dec 23, 2026')).toBeInTheDocument();
  expect(screen.getByText('Q3 FY27 (Aug–Oct 2026)')).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Add to watchlist' })).toBeEnabled();
});

test('a missing price shows as missing', async () => {
  render(<CompanyHeader page={{ ...loadSamplePage('NVDA')!, price: null }} />);
  expect(screen.getByText('Price not available')).toBeInTheDocument();
  expect(screen.queryByText(/Price as of/)).not.toBeInTheDocument();
  await screen.findByRole('button', { name: 'Add to watchlist' });
});

test('a company without quarters shows its latest fiscal year', async () => {
  const page = loadSamplePage('TSM')!;
  page.quarterly.periods = [];
  render(<CompanyHeader page={page} />);
  const latest = page.annual.periods.at(-1)!;
  expect(screen.getByText(`${latest.label} (${latest.calendarLabel})`)).toBeInTheDocument();
  await screen.findByRole('button', { name: 'Add to watchlist' });
});
