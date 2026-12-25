import { render, screen, within } from '@testing-library/react';
import { loadSamplePage } from '@/fixtures';
import { METRIC_LABELS, TILE_IDS } from '@/src/contract/ids';
import { Tiles, ValuationTiles } from './Tiles';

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

test('a missing change shows a dash', () => {
  render(<Tiles tiles={[{ ...tiles[0], yoy: null }]} periods={periods} currency="USD" />);
  expect(screen.getByText('—')).toBeInTheDocument();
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

describe('ValuationTiles', () => {
  const valuation = () => structuredClone(page.quarterly.cards.find((c) => c.id === 'valuation')!);

  test('shows the three multiples, one without a value as missing', () => {
    const card = valuation();
    card.series[0].points.at(-1)!.value = null;
    render(<ValuationTiles card={card} href="/stock/NVDA/valuation" />);
    expect(screen.getByTestId('tile-pe')).toHaveTextContent('P/E—');
    expect(screen.getByTestId('tile-ps')).toHaveTextContent(/^P\/S\d+\.\dx$/);
    expect(screen.getByTestId('tile-pfcf')).toHaveAttribute('href', '/stock/NVDA/valuation');
  });

  test('says why there are none', () => {
    render(<ValuationTiles card={{ ...valuation(), status: 'unavailable', note: 'Valuation needs four quarters of results.' }} href="" />);
    expect(screen.getByText('Valuation needs four quarters of results.')).toBeInTheDocument();
    expect(screen.queryByTestId('tile-pe')).not.toBeInTheDocument();
  });
});
