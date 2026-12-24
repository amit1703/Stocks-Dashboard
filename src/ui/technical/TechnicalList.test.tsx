import { render, screen, within } from '@testing-library/react';
import { sampleRows } from '@/fixtures/technical/samplePage';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { TechnicalList } from './TechnicalList';

const EMPTY = 'Your watchlist is empty. Search for a company to add it.';
const serve = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => Response.json(body, { status })));
afterEach(() => vi.unstubAllGlobals());

const row = async (ticker: string) => (await screen.findByText(ticker)).closest('li')!;

test('a row shows the figures of a stock and links to its chart', async () => {
  serve([{ ticker: 'NVDA', name: 'NVIDIA Corp', close: 212.4, changePct: -1.25, pctFromSma200d: 12.34, trendShort: 'down', trendLong: 'up', cci: 84.6 }]);
  render(<TechnicalList />);
  const nvda = within(await row('NVDA'));
  expect(fetch).toHaveBeenCalledWith('/api/technical/watchlist');
  expect(nvda.getByRole('link')).toHaveAttribute('href', '/technical/NVDA');
  expect(nvda.getByText('NVIDIA Corp')).toBeInTheDocument();
  expect(nvda.getByText('$212.40')).toBeInTheDocument();
  expect(nvda.getByText('-1.3%')).toHaveClass('text-neg');
  expect(nvda.getByText('+12.3%')).toHaveClass('text-pos');
  expect(nvda.getByText('Down')).toHaveClass('text-neg');
  expect(nvda.getByText('Up')).toHaveClass('text-pos');
  expect(nvda.getByText('85')).toBeInTheDocument();
});

test('a figure that is missing shows a dash, never a zero', async () => {
  serve(sampleRows);
  render(<TechnicalList />);
  // NBIS has no 200-day distance, long trend and CCI. TSM has nothing.
  expect(within(await row('NBIS')).getAllByText('—')).toHaveLength(3);
  expect(within(await row('TSM')).getAllByText('—')).toHaveLength(6);
});

test('an empty watchlist says so', async () => {
  serve([]);
  render(<TechnicalList />);
  expect(await screen.findByText(EMPTY)).toBeInTheDocument();
});

test('a failed load does not look like an empty watchlist', async () => {
  serve({}, 500);
  render(<TechnicalList />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load your watchlist.');
  expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
});

test('the list is in Hebrew', async () => {
  serve(sampleRows);
  const { container } = render(<LanguageProvider lang="he"><TechnicalList /></LanguageProvider>);
  await row('NVDA');
  const names = sampleRows.flatMap((r) => [r.name, r.ticker]).sort((a, b) => b.length - a.length);
  const left = names.reduce((text, name) => text.replaceAll(name, ''), container.textContent!).replaceAll('CCI', '');
  expect(left).not.toMatch(/[A-Za-z]/);
});
