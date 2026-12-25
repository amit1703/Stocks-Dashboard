import { render, screen, within } from '@testing-library/react';
import { loadSamplePage } from '@/fixtures';
import { METRIC_LABELS, TILE_IDS } from '@/src/contract/ids';
import { Tiles, MarketTiles } from './Tiles';

const page = loadSamplePage('NVDA')!;
const { tiles, periods } = page.quarterly;

test('shows six tiles in the fixed order', () => {
  render(<Tiles tiles={tiles} periods={periods} currency="USD" />);
  const shown = screen.getAllByTestId(/^tile-/);
  expect(shown.map((t) => t.dataset.testid)).toEqual(TILE_IDS.map((id) => `tile-${id}`));
  shown.forEach((t, i) => expect(t).toHaveTextContent(METRIC_LABELS[tiles[i].metric]));
});

test('a tile shows its value and both changes, and leads to its chart', () => {
  render(<Tiles tiles={tiles} periods={periods} currency="USD" />);
  const revenue = within(screen.getByTestId('tile-revenue'));
  expect(revenue.getByText('$115.8B')).toBeInTheDocument();
  expect(revenue.getByText('QoQ')).toBeInTheDocument();
  expect(revenue.getByText('YoY')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Results of Q3 FY27 (Aug–Oct 2026)' })).toBeInTheDocument();
  expect(screen.getByTestId('tile-epsDiluted')).toHaveAttribute('href', '#chart-earnings');
});

test('revenue growth stands once, as the change of the revenue', () => {
  render(<Tiles tiles={tiles} periods={periods} currency="USD" />);
  expect(screen.getAllByText('+103.2%')).toHaveLength(1);
  expect(screen.queryByText('103.2%')).toBeNull();
  expect(screen.getByTestId('tile-netMargin')).toHaveAttribute('href', '#chart-margins');
});

test('a missing change shows a dash', () => {
  render(<Tiles tiles={[{ ...tiles[0], yoy: null }]} periods={periods} currency="USD" />);
  expect(screen.getByText('—')).toBeInTheDocument();
});

test('a financial company has no tile without a figure', () => {
  const some = tiles.map((tile) => (tile.id === 'grossMargin' ? { ...tile, value: null } : tile));
  const { rerender } = render(<Tiles tiles={some} periods={periods} currency="USD" />);
  expect(screen.getByTestId('tile-grossMargin')).toBeInTheDocument();
  rerender(<Tiles tiles={some} periods={periods} currency="USD" isFinancial />);
  expect(screen.queryByTestId('tile-grossMargin')).not.toBeInTheDocument();
  expect(screen.getByTestId('tile-revenue')).toBeInTheDocument();
});

test('the annual view has no QoQ', () => {
  render(<Tiles tiles={page.annual.tiles} periods={page.annual.periods} currency="USD" />);
  expect(screen.queryByText('QoQ')).not.toBeInTheDocument();
  expect(screen.getAllByText('YoY')).toHaveLength(6);
});

test('a quarterly tile without a previous quarter still shows QoQ as missing', () => {
  render(<Tiles tiles={[{ ...tiles[0], qoq: null }]} periods={periods} currency="USD" />);
  expect(screen.getByText('QoQ')).toBeInTheDocument();
  expect(screen.getByText('—')).toBeInTheDocument();
});

describe('MarketTiles', () => {
  const sample = () => ({
    ...loadSamplePage('NVDA')!,
    price: { value: 150, currency: 'USD', asOf: '2026-12-24T00:00:00.000Z', change: 0.01, high52w: 200, low52w: 100, source: 'sample' as const },
  });
  const show = (data: ReturnType<typeof sample>) => render(<MarketTiles page={data} view="quarterly" href="/stock/NVDA/valuation" />);
  const card = (data: ReturnType<typeof sample>, id: string) => data.quarterly.cards.find((c) => c.id === id)!;

  test('a financial company has no multiple of free cash flow', () => {
    const data = sample();
    data.company.isFinancial = true;
    show(data);
    expect(screen.getByTestId('tile-pe')).toBeInTheDocument();
    expect(screen.queryByTestId('tile-pfcf')).not.toBeInTheDocument();
  });

  test('shows the value of the company, the range of its price and the multiples', () => {
    const data = sample();
    card(data, 'shares').series[0].points.at(-1)!.value = 2e10;
    card(data, 'valuation').series[0].points.at(-1)!.value = null;
    show(data);
    expect(screen.getByTestId('tile-marketCap')).toHaveTextContent('Market cap$3.0T');
    expect(screen.getByTestId('tile-range52w')).toHaveTextContent('$100.00$200.00');
    expect(screen.getByTestId('tile-range52w').querySelector('[style]')).toHaveStyle({ left: '50%' });
    expect(screen.getByTestId('tile-pe')).toHaveTextContent('P/E—');
    expect(screen.getByTestId('tile-ps')).toHaveTextContent(/^P\/S\d+\.\dx$/);
    expect(screen.getByTestId('tile-pfcf')).toHaveAttribute('href', '/stock/NVDA/valuation');
  });

  test('without multiples it says why, and gives no market cap', () => {
    const data = sample();
    Object.assign(card(data, 'valuation'), { status: 'unavailable', note: 'Valuation is hidden for companies that do not report in US dollars.' });
    show(data);
    expect(screen.getByText(/^Valuation is hidden/)).toBeInTheDocument();
    expect(screen.queryByTestId('tile-marketCap')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tile-pe')).not.toBeInTheDocument();
    expect(screen.getByTestId('tile-range52w')).toBeInTheDocument();
  });
});
