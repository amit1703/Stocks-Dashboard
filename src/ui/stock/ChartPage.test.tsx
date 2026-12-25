import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadSamplePage } from '@/fixtures';
import { formatValue } from '@/src/contract/format';
import type { CardId } from '@/src/contract/ids';
import { chartPath, stockPath, viewFromQuery } from '@/src/ui/shell/paths';
import { ChartPage } from './ChartPage';

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(location.search) }));

// jsdom has no layout. Give every element a size so that Recharts draws its marks.
beforeAll(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(240);
});
afterAll(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const sample = (ticker: string) => loadSamplePage(ticker)!;
beforeEach(() => localStorage.clear());
const show = (ticker: string, cardId: CardId, view?: 'quarterly' | 'annual', range?: 20 | 12 | 4) => {
  history.replaceState(null, '', chartPath(ticker, cardId, view, range));
  return render(<ChartPage page={sample(ticker)} cardId={cardId} />);
};

test('shows the chart with its sentence, the figures for context and the full explanation', () => {
  const page = sample('NVDA');
  show('NVDA', 'revenue');
  expect(screen.getByRole('heading', { level: 1, name: 'Revenue' })).toBeInTheDocument();
  expect(screen.getByText('Revenue rose from a year ago and from last quarter.')).toBeInTheDocument();
  const latest = page.quarterly.cards[0].series[0].points.at(-1)!.value;
  expect(screen.getByTestId('stat-latest')).toHaveTextContent(`Latest${formatValue(latest, 'currency', 'USD')}Q3 FY27`);
  expect(screen.getByTestId('stat-yearEarlier')).toHaveTextContent('Q3 FY26');
  expect(screen.getByTestId('stat-lastFour')).toHaveTextContent('Last four quarters together');
  for (const heading of ['What it is', 'How it is calculated', 'Why it matters', 'What to watch for']) {
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
  }
});

test('the margins of a financial company are its net margin alone, in the chart, the figures and the table', () => {
  history.replaceState(null, '', chartPath('NVDA', 'margins'));
  const page = structuredClone(sample('NVDA'));
  page.company.isFinancial = true;
  render(<ChartPage page={page} cardId="margins" />);
  expect(screen.getByRole('heading', { name: 'Key figures · Net margin' })).toBeInTheDocument();
  expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Period', 'Net margin', 'QoQ', 'YoY']);
  expect(screen.queryByTestId('alone-grossMargin')).not.toBeInTheDocument();
});

test('lists every figure of the range, newest first, and follows the range and the view', async () => {
  show('NVDA', 'revenue', 'quarterly', 12);
  const rows = () => within(screen.getByRole('region', { name: 'All figures' })).getAllByRole('row');
  expect(rows()).toHaveLength(13);
  expect(rows()[1]).toHaveTextContent('Q3 FY27');
  await userEvent.click(screen.getByRole('button', { name: '1Y' }));
  expect(rows()).toHaveLength(5);
  await userEvent.click(screen.getByRole('button', { name: 'Annual' }));
  expect(rows()[1]).toHaveTextContent(/^FY\d\d/);
  expect(screen.getByTestId('stat-previousYear')).toBeInTheDocument();
  expect(screen.queryByTestId('stat-lastFour')).not.toBeInTheDocument();
});

test('opens with the choice made on the page of the company', () => {
  localStorage.setItem('stock.view', '{"view":"annual","range":12}');
  show('NVDA', 'revenue');
  expect(screen.getByRole('button', { name: 'Annual' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: '3Y' })).toHaveAttribute('aria-pressed', 'true');
});

test('a chart of several measures also draws each on its own', () => {
  show('NVDA', 'margins');
  expect(screen.getAllByTestId(/^alone-/).map((e) => e.dataset.testid)).toEqual(['alone-grossMargin', 'alone-operatingMargin', 'alone-netMargin']);
  expect(screen.getByTestId('alone-grossMargin').querySelector('.recharts-wrapper')).not.toBeNull();
});

test('a chart of one measure has no such part', () => {
  show('NVDA', 'revenue');
  expect(screen.queryByRole('region', { name: 'Each measure on its own' })).not.toBeInTheDocument();
});

test('names the terms of the page, each leading to the glossary', () => {
  show('NVDA', 'capex');
  const terms = within(screen.getByRole('region', { name: 'Terms on this page' }));
  expect(terms.getByRole('link', { name: 'Capex' })).toHaveAttribute('href', '/glossary#capex');
});

test('leads back to the chart on the company page and on to the neighbouring charts, keeping the view', () => {
  const { unmount } = show('NVDA', 'revenue');
  expect(screen.getByRole('link', { name: /Back to NVDA/ })).toHaveAttribute('href', '/stock/NVDA#chart-revenue');
  const other = within(screen.getByRole('navigation', { name: 'Other charts' }));
  expect(other.getAllByRole('link')).toHaveLength(1);
  expect(other.getByRole('link', { name: /Next.*Revenue growth/ })).toHaveAttribute('href', '/stock/NVDA/revenueGrowth');
  unmount();
  show('NVDA', 'margins', 'annual', 12);
  expect(screen.getByRole('link', { name: /Back to NVDA/ })).toHaveAttribute('href', '/stock/NVDA?view=annual&range=12#chart-margins');
  expect(screen.getByRole('link', { name: /Previous.*Revenue growth/ })).toHaveAttribute('href', '/stock/NVDA/revenueGrowth?view=annual&range=12');
});

test('a company with years only opens in the annual view', () => {
  show('TSM', 'revenue', 'quarterly');
  expect(screen.getByRole('button', { name: 'Annual' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByTestId('stat-previousYear')).toBeInTheDocument();
});

test('a chart without figures still explains itself', () => {
  show('TSM', 'valuation');
  expect(screen.getByText('Valuation is hidden for companies that do not report in US dollars.')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'How it is calculated' })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'All figures' })).not.toBeInTheDocument();
  expect(screen.queryByTestId('stat-latest')).not.toBeInTheDocument();
});

test('a chart the company does not have shows nothing', () => {
  const { container } = show('SNOW', 'inventory');
  expect(container).toBeEmptyDOMElement();
});

describe('addresses', () => {
  test('leave out the view and range a page opens with', () => {
    expect(stockPath('NVDA')).toBe('/stock/NVDA');
    expect(stockPath('BRK-B', 'quarterly', 20)).toBe('/stock/BRK-B');
    expect(chartPath('NVDA', 'capex', 'annual')).toBe('/stock/NVDA/capex?view=annual');
    expect(chartPath('NVDA', 'capex', 'quarterly', 4)).toBe('/stock/NVDA/capex?range=4');
  });

  test('read the view and range back, and ignore anything else', () => {
    expect(viewFromQuery({ view: 'annual', range: '12' })).toEqual({ view: 'annual', range: 12 });
    expect(viewFromQuery({ view: 'weekly', range: '7' })).toEqual({ view: undefined, range: undefined });
    expect(viewFromQuery({})).toEqual({ view: undefined, range: undefined });
  });
});
