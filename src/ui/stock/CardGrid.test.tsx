import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    expect(card.getByRole('heading', { name: CARD_DEFS[id].title })).toBeInTheDocument();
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
  expect(within(screen.getByTestId('card-margins')).getAllByRole('listitem').map((i) => i.textContent))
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

test('a card shows the latest number of each series beside its chart', () => {
  const page = sample('NVDA');
  show(page);
  const tile = page.quarterly.tiles.find((t) => t.id === 'grossMargin')!;
  expect(screen.getByTestId('latest-grossMargin')).toHaveTextContent(formatValue(tile.value, 'percent'));
});

describe('Learn more', () => {
  const open = (title: string) => userEvent.click(screen.getByRole('button', { name: `Learn more about ${title}` }));
  afterEach(() => window.history.replaceState(null, '', '/'));

  test('opens the full explanation and every figure on a screen of its own', async () => {
    const page = sample('NVDA');
    show(page, 'quarterly', 12);
    await open('Revenue');
    const dialog = within(screen.getByRole('dialog', { name: 'Revenue' }));
    expect(dialog.getByText('How it is calculated')).toBeInTheDocument();
    const rows = dialog.getAllByRole('row');
    expect(rows).toHaveLength(13);
    expect(rows[1]).toHaveTextContent(page.quarterly.periods.at(-1)!.label);
  });

  test('moves to the next chart, and closes', async () => {
    show(sample('NVDA'));
    await open('Revenue');
    expect(screen.queryByRole('button', { name: /^Previous/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^Next/ }));
    expect(screen.getByRole('dialog', { name: 'Revenue growth' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('the Back button closes it', async () => {
    show(sample('NVDA'));
    await open('Margins');
    expect(window.location.hash).toBe('#learn-margins');
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
