import { render, screen, within } from '@testing-library/react';
import { loadSamplePage } from '@/fixtures';
import { formatValue } from '@/src/contract/format';
import { CARD_DEFS, CARD_IDS } from '@/src/contract/ids';
import type { CompanyPageData } from '@/src/contract/types';
import { CardGrid } from './CardGrid';

// jsdom has no layout. Give every element a size so that Recharts draws its marks.
beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(240);
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const show = (page: CompanyPageData, view: 'quarterly' | 'annual' = 'quarterly', range: 20 | 12 | 4 = 20) =>
  render(<CardGrid page={page} view={view} range={range} />);
const sample = (ticker: string) => loadSamplePage(ticker)!;
const cardIds = () => screen.getAllByTestId(/^card-/).map((c) => c.dataset.testid!.replace('card-', ''));
const bars = (card: HTMLElement) => card.querySelectorAll('.recharts-bar-rectangle path');

test('shows all cards in order, each with its title and source', () => {
  show(sample('NVDA'));
  expect(cardIds()).toEqual([...CARD_IDS]);
  for (const id of CARD_IDS) {
    const card = within(screen.getByTestId(`card-${id}`));
    expect(card.getByRole('heading', { name: new RegExp(`^${CARD_DEFS[id].title.replace('/', '\\/')}`) })).toBeInTheDocument();
    expect(card.getByText('Source: SEC filings (10-Q, 10-K)')).toBeInTheDocument();
  }
  expect(screen.queryByText('Not reported by this company')).not.toBeInTheDocument();
});

test('leaves out a card the company does not report and names it at the bottom', () => {
  show(sample('SNOW'));
  expect(cardIds()).toHaveLength(11);
  expect(cardIds()).not.toContain('inventory');
  const list = screen.getByRole('region', { name: 'Not reported by this company' });
  expect(list).toHaveTextContent('Inventory');
});

test('an unavailable card shows its note instead of a chart', () => {
  show(sample('TSM'), 'annual');
  const card = screen.getByTestId('card-valuation');
  expect(card).toHaveTextContent('Valuation is hidden for companies that do not report in US dollars.');
  expect(card.querySelector('.recharts-wrapper')).toBeNull();
  expect(within(card).queryAllByTestId(/^stat-/)).toHaveLength(0);
});

test('a short history draws only the periods that exist', () => {
  show(sample('NBIS'));
  expect(bars(screen.getByTestId('card-revenue'))).toHaveLength(9);
  expect(screen.getByTestId('card-revenueGrowth')).toHaveTextContent('Complete data is available from');
});

test('the range limits the periods drawn', () => {
  show(sample('NVDA'), 'quarterly', 12);
  expect(bars(screen.getByTestId('card-revenue'))).toHaveLength(12);
});

test('the annual view draws years', () => {
  show(sample('NVDA'), 'annual', 12);
  expect(bars(screen.getByTestId('card-revenue'))).toHaveLength(3);
});

test('the annual view leaves out quarter-over-quarter growth', () => {
  show(sample('NVDA'), 'annual');
  expect(screen.getByTestId('card-revenueGrowth')).not.toHaveTextContent('Revenue growth QoQ');
});

test('a missing value draws no bar, and a range without values says so', () => {
  const page = sample('NVDA');
  const points = page.quarterly.cards[0].series[0].points;
  points.at(-2)!.value = null;
  const { unmount } = show(page, 'quarterly', 4);
  expect(bars(screen.getByTestId('card-revenue'))).toHaveLength(3);
  unmount();
  points.slice(-4).forEach((p) => { p.value = null; });
  show(page, 'quarterly', 4);
  expect(screen.getByTestId('card-revenue')).toHaveTextContent('No data in this range.');
});

test('a line with a gap has a point on every figure, and its note names the measure', () => {
  show(sample('NBIS'));
  const card = screen.getByTestId('card-earnings');
  expect(card.querySelectorAll('.recharts-line-dots circle')).toHaveLength(7);
  expect(card).toHaveTextContent('No figure was published for Diluted EPS in Q4 FY24, Q4 FY25.');
});

test('a possible unadjusted split is marked on the chart and named under it', () => {
  const page = sample('NVDA');
  const shares = page.quarterly.cards.find((c) => c.id === 'shares')!;
  shares.series[0].points.at(-3)!.flags = ['possibleSplit'];
  show(page);
  const card = screen.getByTestId('card-shares');
  expect(card.querySelectorAll('.recharts-reference-dot')).toHaveLength(1);
  expect(card).toHaveTextContent('Possible unadjusted stock split');
});

test('a card with several series has a legend, a card with one does not', () => {
  show(sample('NVDA'));
  expect(within(screen.getByTestId('card-margins')).getAllByRole('listitem').map((i) => i.textContent!.replace(/\s*[\d.]+%$/, '')))
    .toEqual(['Gross margin', 'Operating margin', 'Net margin']);
  expect(within(screen.getByTestId('card-revenue')).queryByRole('list')).not.toBeInTheDocument();
});

test('valuation shows three stats and the price they use', () => {
  const page = sample('NVDA');
  page.price!.value = 1234.5;
  page.quarterly.cards.at(-1)!.series[0].points.at(-1)!.value = null;
  show(page);
  const card = screen.getByTestId('card-valuation');
  expect(within(card).getAllByTestId(/^stat-/)).toHaveLength(3);
  expect(within(card).getByTestId('stat-pe')).toHaveTextContent('P/E—');
  expect(within(card).getByTestId('stat-ps')).toHaveTextContent(/P\/S\d+\.\dx/);
  expect(card).toHaveTextContent('Trailing twelve months at $1234.50');
});

test('a card opens with a sentence on its latest figure, with the change in colour', () => {
  show(sample('NVDA'));
  const card = screen.getByTestId('card-margins');
  expect(card).toHaveTextContent(/Gross margin was \d+\.\d% in Q3 FY27/);
  expect(within(card).getByText(/^up \d/)).toHaveClass('text-pos');
  expect(within(card).getByText(/^down \d/)).toHaveClass('text-neg');
});

test('the legend gives the latest number of each series', () => {
  const page = sample('NVDA');
  show(page);
  const tile = page.quarterly.tiles.find((t) => t.id === 'grossMargin')!;
  expect(within(screen.getByTestId('card-margins')).getAllByRole('listitem')[0]).toHaveTextContent(formatValue(tile.value, 'percent'));
});

test('Learn more leads to the page of the chart, in the view and range on screen', () => {
  const { unmount } = show(sample('NVDA'));
  expect(screen.getByRole('link', { name: 'Learn more about Revenue' })).toHaveAttribute('href', '/stock/NVDA/revenue');
  unmount();
  show(sample('NVDA'), 'annual', 12);
  expect(screen.getByRole('link', { name: 'Learn more about Margins' })).toHaveAttribute('href', '/stock/NVDA/margins?view=annual&range=12');
});
