import { act, fireEvent, render, screen, within } from '@testing-library/react';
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

const fold = (page: CompanyPageData, view: 'quarterly' | 'annual' = 'quarterly', range: 20 | 12 | 4 = 20) =>
  render(<CardGrid page={page} view={view} range={range} />);
/** The page with every group open. */
const show = (...args: Parameters<typeof fold>) => {
  const result = fold(...args);
  screen.getAllByRole('button', { expanded: false }).forEach((button) => fireEvent.click(button));
  return result;
};
const DRAWN = CARD_IDS.filter((id) => id !== 'valuation'); // its figures are tiles
const sample = (ticker: string) => loadSamplePage(ticker)!;
/** The charts a narrow screen shows. A wide one shows all of them. */
const unfolded = () => cardIds().filter((id) => !screen.getByTestId(`card-${id}`).classList.contains('max-lg:invisible'));
const cardIds = () => screen.getAllByTestId(/^card-/).map((c) => c.dataset.testid!.replace('card-', ''));
const bars = (card: HTMLElement) => card.querySelectorAll('.recharts-bar-rectangle path');

test('shows all cards in order, each with its title, and the source once', () => {
  show(sample('MSFT'));
  expect(cardIds()).toEqual([...DRAWN]);
  for (const id of DRAWN) {
    const card = within(screen.getByTestId(`card-${id}`));
    expect(card.getByRole('heading', { name: new RegExp(`^${CARD_DEFS[id].title.replace('/', '\\/')}`) })).toBeInTheDocument();
  }
  expect(screen.getAllByText('Source: SEC filings (10-Q, 10-K)')).toHaveLength(1);
  expect(screen.queryByText('Not reported by this company')).not.toBeInTheDocument();
});

test('leaves out a card the company does not report and names it at the bottom', () => {
  show(sample('SNOW'));
  expect(cardIds()).toHaveLength(11);
  expect(cardIds()).not.toContain('inventory');
  const list = screen.getByRole('region', { name: 'Not reported by this company' });
  expect(list).toHaveTextContent('Inventory');
});

test('an unavailable card shows its note instead of a chart, and does not open its group', () => {
  const page = sample('NVDA');
  const revenue = page.quarterly.cards[0];
  Object.assign(revenue, { status: 'unavailable', note: 'There is not enough history to show this yet.' });
  fold(page);
  expect(cardIds()[0]).toBe('revenueGrowth');
  fireEvent.click(screen.getByRole('button', { name: '1 more chart: Revenue' }));
  const card = screen.getByTestId('card-revenue');
  expect(card).toHaveTextContent('There is not enough history to show this yet.');
  expect(card.querySelector('.recharts-wrapper')).toBeNull();
});

test('a narrow screen opens with one chart of each group, and a button names, opens and closes the rest', () => {
  fold(sample('NVDA'));
  expect(cardIds()).toEqual(DRAWN.filter((id) => id !== 'backlog')); // too small next to its revenue
  expect(unfolded()).toEqual(['revenue', 'margins', 'freeCashFlow', 'cashDebt']);
  fireEvent.click(screen.getByRole('button', { name: '3 more charts: Capex, R&D, Stock-based compensation' }));
  expect(unfolded()).toEqual(['revenue', 'margins', 'freeCashFlow', 'capex', 'rnd', 'sbc', 'cashDebt']);
  fireEvent.click(screen.getByRole('button', { name: 'Show fewer charts' }));
  expect(unfolded()).toHaveLength(4);
});

test('the first chart takes a whole row only in a group with an odd number of charts', () => {
  fold(sample('NVDA'));
  expect(cardIds().filter((id) => screen.getByTestId(`card-${id}`).classList.contains('lg:col-span-2'))).toEqual(['cashDebt']);
});

test('an address or a tile that leads to a folded chart opens its group and goes to it', () => {
  const scrolled: string[] = [];
  Element.prototype.scrollIntoView = function scrollIntoView() { scrolled.push(this.id); };
  window.location.hash = '#chart-capex';
  fold(sample('NVDA'));
  expect(unfolded()).toContain('capex');
  act(() => {
    window.location.hash = '#chart-earnings';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  expect(unfolded()).toContain('earnings');
  expect(scrolled).toEqual(['chart-capex', 'chart-earnings']);
  window.location.hash = '';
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

test('a measure on another scale is a line over the bars, and the two scales share their grid lines', () => {
  show(sample('NVDA'));
  const card = screen.getByTestId('card-earnings');
  const [left, right] = [...card.querySelectorAll('.recharts-yAxis-tick-labels')].map((axis) => [...axis.querySelectorAll('.recharts-cartesian-axis-tick-value')]);
  expect(left[0]).toHaveTextContent('$0');
  expect(right[0]).toHaveTextContent('$0.00');
  expect(right.map((tick) => tick.getAttribute('y'))).toEqual(left.map((tick) => tick.getAttribute('y')));
  // Over the bars, and not in a strip under them: the last point of the line stands above the zero line.
  const last = [...card.querySelectorAll('.recharts-line-dots circle')].at(-1)!;
  expect(Number(last.getAttribute('cy'))).toBeLessThan(Number(left[0].getAttribute('y')));
});

test('a tick under zero that is there only for the other scale has no label', () => {
  show(sample('NVDA'));
  const [left, right] = [...screen.getByTestId('card-inventory').querySelectorAll('.recharts-yAxis-tick-labels')]
    .map((axis) => [...axis.querySelectorAll('.recharts-cartesian-axis-tick-value')].map((tick) => tick.textContent));
  // Growth went under zero, and inventory cannot.
  expect(right[0]).toBe('-100%');
  expect(left.slice(0, 2)).toEqual(['', '$0']);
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

test('a card opens with one plain sentence, without figures', () => {
  show(sample('NVDA'));
  expect(screen.getByTestId('card-margins')).toHaveTextContent('Gross margin rose from a year ago and barely changed from last quarter.');
  expect(screen.getByTestId('card-cashDebt')).toHaveTextContent('The company has more cash than debt.');
});

test('a sentence about an older period names that period', () => {
  const page = sample('NVDA');
  page.quarterly.cards[0].series[0].points.at(-1)!.value = null;
  show(page);
  expect(within(screen.getByTestId('card-revenue')).getByRole('heading')).toHaveTextContent('Revenue · Q2 FY27');
  expect(within(screen.getByTestId('card-margins')).getByRole('heading')).toHaveTextContent(/^Margins$/);
});

test('the legend gives the latest number only of what the tiles do not have', () => {
  const page = sample('NVDA');
  show(page);
  const latest = (card: string, metric: string) => {
    const series = page.quarterly.cards.find((c) => c.id === card)!.series.find((s) => s.metric === metric)!;
    return formatValue(series.points.at(-1)!.value, series.unit, 'USD');
  };
  const legend = (card: string) => within(screen.getByTestId(`card-${card}`)).getAllByRole('listitem').map((item) => item.textContent);
  expect(legend('margins')).toEqual(['Gross margin', 'Operating margin', 'Net margin']);
  expect(legend('revenueGrowth')).toEqual(['Revenue growth YoY', 'Revenue growth QoQ']);
  expect(legend('capex')[0]).toBe(`Capex${latest('capex', 'capex')}`);
  expect(legend('shares')).toEqual([`Diluted shares${latest('shares', 'sharesDiluted')}`]);
});

test('Learn more leads to the page of the chart, in the view and range on screen', () => {
  const { unmount } = show(sample('NVDA'));
  expect(screen.getByRole('link', { name: 'Learn more about Revenue' })).toHaveAttribute('href', '/stock/NVDA/revenue');
  unmount();
  show(sample('NVDA'), 'annual', 12);
  expect(screen.getByRole('link', { name: 'Learn more about Margins' })).toHaveAttribute('href', '/stock/NVDA/margins?view=annual&range=12');
});
