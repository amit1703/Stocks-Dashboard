import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadSamplePage } from '@/fixtures';
import type { Tile } from '@/src/contract/types';
import { StockView } from './StockView';

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(location.search) }));

// Both components belong to another workstream; what matters here is what the view passes to them.
vi.mock('@/src/ui/stock/Tiles', () => ({
  Tiles: ({ tiles, currency }: { tiles: Tile[]; currency: string }) =>
    <div data-testid="tiles" data-period={tiles[0].period} data-currency={currency} />,
  MarketTiles: ({ href }: { href: string }) => <a data-testid="valuation" href={href} />,
}));
vi.mock('@/src/ui/stock/CardGrid', () => ({
  CardGrid: ({ view, range }: { view: string; range: number }) =>
    <div data-testid="cards" data-view={view} data-range={range} />,
}));

beforeEach(() => {
  localStorage.clear();
  history.replaceState(null, '', '/stock/NVDA');
});

test('starts quarterly over five years and follows the controls', async () => {
  const page = loadSamplePage('NVDA')!;
  render(<StockView page={page} />);
  const cards = screen.getByTestId('cards');
  const tiles = screen.getByTestId('tiles');
  expect(cards).toHaveAttribute('data-view', 'quarterly');
  expect(cards).toHaveAttribute('data-range', '20');
  expect(tiles).toHaveAttribute('data-period', page.quarterly.tiles[0].period);
  expect(tiles).toHaveAttribute('data-currency', 'USD');

  await userEvent.click(screen.getByRole('button', { name: '3Y' }));
  expect(cards).toHaveAttribute('data-range', '12');

  await userEvent.click(screen.getByRole('button', { name: 'Annual' }));
  expect(cards).toHaveAttribute('data-view', 'annual');
  expect(tiles).toHaveAttribute('data-period', page.annual.tiles[0].period);
});

test('a company without quarters opens in the annual view', () => {
  const page = loadSamplePage('TSM')!;
  page.quarterly.periods = [];
  render(<StockView page={page} />);
  expect(screen.getByTestId('cards')).toHaveAttribute('data-view', 'annual');
  expect(screen.getByRole('button', { name: 'Quarterly' })).toBeDisabled();
});

test('the choice is kept for the next visit, here and on another stock', async () => {
  const { unmount } = render(<StockView page={loadSamplePage('NVDA')!} />);
  await userEvent.click(screen.getByRole('button', { name: 'Annual' }));
  await userEvent.click(screen.getByRole('button', { name: '1Y' }));
  unmount();
  render(<StockView page={loadSamplePage('AAPL') ?? loadSamplePage('SNOW')!} />);
  expect(screen.getByTestId('cards')).toHaveAttribute('data-view', 'annual');
  expect(screen.getByTestId('cards')).toHaveAttribute('data-range', '4');
});

test('an address with a view wins over the stored one, until another is chosen', async () => {
  localStorage.setItem('stock.view', '{"view":"quarterly","range":4}');
  history.replaceState(null, '', '/stock/NVDA?view=annual&range=12#chart-revenue');
  const { unmount } = render(<StockView page={loadSamplePage('NVDA')!} />);
  expect(screen.getByTestId('cards')).toHaveAttribute('data-view', 'annual');
  expect(screen.getByTestId('cards')).toHaveAttribute('data-range', '12');
  await userEvent.click(screen.getByRole('button', { name: 'Quarterly' }));
  expect(screen.getByTestId('cards')).toHaveAttribute('data-view', 'quarterly');
  expect(location.pathname + location.search + location.hash).toBe('/stock/NVDA#chart-revenue');
  unmount();
  render(<StockView page={loadSamplePage('NVDA')!} />);
  expect(screen.getByTestId('cards')).toHaveAttribute('data-view', 'quarterly');
  expect(screen.getByTestId('cards')).toHaveAttribute('data-range', '12');
});

test('a company without quarters does not change the stored choice to annual', async () => {
  const page = loadSamplePage('TSM')!;
  page.quarterly.periods = [];
  const { unmount } = render(<StockView page={page} />);
  await userEvent.click(screen.getByRole('button', { name: '3Y' }));
  unmount();
  render(<StockView page={loadSamplePage('NVDA')!} />);
  expect(screen.getByTestId('cards')).toHaveAttribute('data-view', 'quarterly');
  expect(screen.getByTestId('cards')).toHaveAttribute('data-range', '12');
});

test('a damaged stored choice falls back to quarterly over five years', () => {
  localStorage.setItem('stock.view', '{"view":"weekly","range":7}');
  render(<StockView page={loadSamplePage('NVDA')!} />);
  expect(screen.getByTestId('cards')).toHaveAttribute('data-view', 'quarterly');
  expect(screen.getByTestId('cards')).toHaveAttribute('data-range', '20');
});

test('links to every part of the page, and to the news when there is some', () => {
  const { rerender } = render(<StockView page={loadSamplePage('NVDA')!} />);
  const links = () => within(screen.getByRole('navigation', { name: 'Chart groups' })).getAllByRole('link').map((a) => a.getAttribute('href'));
  expect(links()).toEqual(['#growth', '#profitability', '#cash', '#balance']);
  rerender(<StockView page={loadSamplePage('NVDA')!} news={<p>headlines</p>} />);
  expect(links().at(-1)).toBe('#company-news');
  expect(document.querySelector('#company-news')).toHaveTextContent('headlines');
  rerender(<StockView page={loadSamplePage('NVDA')!} review={<p>summary</p>} news={<p>headlines</p>} />);
  expect(links()).toEqual(['#ai-review', '#growth', '#profitability', '#cash', '#balance', '#company-news']);
  rerender(<StockView page={loadSamplePage('NVDA')!} review={<p>summary</p>} voices={<p>opinions</p>} news={<p>headlines</p>} />);
  expect(links()).toEqual(['#ai-review', '#investors', '#growth', '#profitability', '#cash', '#balance', '#company-news']);
});

test('the summary and the investors stand after the figures and before the charts', () => {
  render(<StockView page={loadSamplePage('NVDA')!} review={<p>summary</p>} voices={<p>opinions</p>} news={<p>headlines</p>} />);
  const parts = [screen.getByTestId('tiles'), ...['summary', 'opinions'].map((text) => screen.getByText(text)), screen.getByTestId('cards'), screen.getByText('headlines')];
  parts.slice(1).forEach((part, i) => expect(parts[i].compareDocumentPosition(part)).toBe(Node.DOCUMENT_POSITION_FOLLOWING));
});
