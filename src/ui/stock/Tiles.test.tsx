import { render, screen, within } from '@testing-library/react';
import { loadSamplePage } from '@/fixtures';
import { METRIC_LABELS, TILE_IDS } from '@/src/contract/ids';
import { Tiles } from './Tiles';

const page = loadSamplePage('NVDA')!;
const { tiles, periods } = page.quarterly;

test('shows six tiles in the fixed order', () => {
  render(<Tiles tiles={tiles} periods={periods} currency="USD" />);
  const shown = screen.getAllByTestId(/^tile-/);
  expect(shown.map((t) => t.dataset.testid)).toEqual(TILE_IDS.map((id) => `tile-${id}`));
  shown.forEach((t, i) => expect(t).toHaveTextContent(METRIC_LABELS[tiles[i].metric]));
});

test('a tile shows its value, both changes and the fiscal period', () => {
  render(<Tiles tiles={tiles} periods={periods} currency="USD" />);
  const revenue = within(screen.getByTestId('tile-revenue'));
  expect(revenue.getByText('$115.8B')).toBeInTheDocument();
  expect(revenue.getByText('QoQ')).toBeInTheDocument();
  expect(revenue.getByText('YoY')).toBeInTheDocument();
  expect(revenue.getByText('Q3 FY27')).toBeInTheDocument();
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
