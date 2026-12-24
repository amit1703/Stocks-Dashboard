import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import StockError from '@/app/stock/[ticker]/error';
import StockLoading from '@/app/stock/[ticker]/loading';
import StockNotFound from '@/app/stock/[ticker]/not-found';
import { SetupNeeded } from '@/app/stock/[ticker]/SetupNeeded';
import { StockView } from '@/app/stock/[ticker]/StockView';
import { loadSamplePage, SAMPLE_TICKERS } from '@/fixtures';
import { getGlossary } from '@/src/explain/terms';
import { stripIsolates } from '@/src/i18n/bidi';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import news from '@/fixtures/news.json';
import { NewsPanel } from './news/NewsPanel';
import { CompanyHeader } from './shell/CompanyHeader';
import { GlossaryList } from './shell/GlossaryList';
import { Notices } from './shell/Notices';
import { SearchBox } from './shell/SearchBox';
import { WatchlistPanel } from './shell/WatchlistPanel';
import { ChartPage } from './stock/ChartPage';
import { ChartTooltip } from './stock/ChartTooltip';
import { cardsInOrder } from './stock/groups';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useParams: () => ({ ticker: 'zzzz' }) }));

const hebrew = (ui: ReactElement) => render(<LanguageProvider lang="he">{ui}</LanguageProvider>);
const serve = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => Response.json(body, { status })));
beforeEach(() => serve([]));
afterEach(() => vi.unstubAllGlobals());

// What stays in Latin letters: abbreviations, period labels, currencies, scales, source names, tickers and settings.
const LATIN = /\b(?:Q\d|FY\d\d|YoY|QoQ|EPS|FCF|R&D|SBC|Capex|P\/E|P\/S|P\/FCF|USD|TWD|SEC|\d\d-[A-Z]|6-K|Alpha Vantage|Finnhub|API|Nebius|Yandex|top line|research and development|capital expenditure|ZZZZ|SEC_CONTACT|\.?env\.local)\b|\d[BMTKx]\b/g;

function expectHebrew(allowed: string[] = []) {
  const texts: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) texts.push(walker.currentNode.textContent!);
  for (const element of document.body.querySelectorAll('[aria-label],[title],[placeholder]')) {
    texts.push(...['aria-label', 'title', 'placeholder'].map((name) => element.getAttribute(name) ?? ''));
  }
  const english = texts.map(stripIsolates)
    .map((text) => [...allowed].sort((a, b) => b.length - a.length).reduce((rest, name) => rest.replaceAll(name, ''), text).replace(LATIN, ''))
    .filter((text) => /[A-Za-z]/.test(text));
  expect(english).toEqual([]);
}

test.each(SAMPLE_TICKERS)('%s: the stock page has no English left, in both views', async (ticker) => {
  const page = loadSamplePage(ticker)!;
  hebrew(<><CompanyHeader page={page} /><Notices notices={page.notices} /><StockView page={page} /></>);
  await screen.findByRole('button', { name: 'הוספה למעקב' });
  expectHebrew([ticker, page.company.name]);
  await userEvent.click(screen.getByRole('button', { name: 'שנתי' }));
  expectHebrew([ticker, page.company.name]);
  expect(screen.getAllByRole('link', { name: /^הסבר מלא/ }).length).toBeGreaterThan(0);
});

test.each(SAMPLE_TICKERS)('%s: the page of every chart has no English left, in both views', async (ticker) => {
  const page = loadSamplePage(ticker)!;
  // The terms at the bottom are glossary entries, which carry English names and what an abbreviation stands for.
  const allowed = [ticker, page.company.name, ...getGlossary('he').flatMap((entry) => [stripIsolates(entry.short), entry.english ?? ''])].filter(Boolean);
  for (const { id } of cardsInOrder(page.annual.cards)) {
    const { unmount } = hebrew(<ChartPage page={page} cardId={id} />);
    expect(screen.getByText('איך מחשבים')).toBeInTheDocument();
    expectHebrew(allowed);
    await userEvent.click(screen.getByRole('button', { name: 'שנתי' }));
    expectHebrew(allowed);
    unmount();
  }
});

test('a tooltip reads right to left inside the left-to-right chart', () => {
  const page = loadSamplePage('NVDA')!;
  const { periods, cards } = page.quarterly;
  const { container } = hebrew(<ChartTooltip active label={periods.at(-1)!.key} card={cards[4]} periods={periods} currency="USD" />);
  expect(container.firstChild).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('אוגוסט–אוקטובר 2026')).toBeInTheDocument();
  expectHebrew();
});

test('a negative figure is set left to right', () => {
  hebrew(<StockView page={loadSamplePage('NBIS')!} />);
  const value = within(screen.getByTestId('tile-freeCashFlow')).getByText(/^-\$/);
  expect(value.closest('[dir]')).toHaveAttribute('dir', 'ltr');
});

test('the watchlist is in Hebrew: empty, filled and failed', async () => {
  const { unmount } = hebrew(<WatchlistPanel />);
  expectHebrew();
  await screen.findByText(/רשימת המעקב ריקה/);
  expectHebrew();
  unmount();
  serve([{ ticker: 'NVDA', name: 'NVIDIA Corp', price: 212.4, priceAsOf: '2026-12-23T21:00:00.000Z', revenueGrowthYoY: 1.03,
    period: 'Q3 FY27', revenue: 115.8e9, currency: 'USD', revenueTrend: [1, 2, 3] }]);
  const filled = hebrew(<WatchlistPanel />);
  await screen.findByRole('link');
  expectHebrew(['NVDA', 'NVIDIA Corp']);
  serve({}, 500);
  await userEvent.click(screen.getByRole('button', { name: /NVDA/ }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expectHebrew(['NVDA', 'NVIDIA Corp']);
  filled.unmount();
  hebrew(<WatchlistPanel />);
  await screen.findByRole('alert');
  expectHebrew();
});

test('the news screen is in Hebrew, and headlines stay as published', async () => {
  serve(news);
  hebrew(<NewsPanel />);
  await screen.findByRole('region', { name: 'חדש מאז הביקור האחרון' });
  const published = [...news.stories, ...news.filings].flatMap((s) => [s.publisher, s.summary, ...s.tickers, ...(s.publisher === 'SEC' ? [s.title.split(':')[0]] : [s.title]),
    ...s.others.flatMap((o) => [o.publisher, o.title])]).filter(Boolean);
  expectHebrew([...published, ...news.sources.map((s) => s.name)]);
  const headline = screen.getByText(news.stories.find((s) => s.publisher !== 'SEC')!.title);
  expect(headline).toHaveAttribute('dir', 'ltr');
});

test.each([[[], 200], [{}, 500], [{ error: 'sec_contact_missing' }, 503]])('the search box is in Hebrew after %j', async (body, status) => {
  serve(body, status);
  hebrew(<SearchBox />);
  await userEvent.type(screen.getByRole('combobox'), 'qq');
  expectHebrew();
  await waitFor(() => expect(screen.getByRole('status')).not.toHaveTextContent('מחפש'));
  expectHebrew();
});

test('the other screens are in Hebrew', () => {
  hebrew(<><StockError error={new Error('x')} reset={vi.fn()} /><StockLoading /><StockNotFound /></>);
  expectHebrew();
});

test('the missing setting is explained in Hebrew, and the line to copy stays as it is', () => {
  hebrew(<SetupNeeded />);
  expect(screen.getByText('SEC_CONTACT=Your Name you@example.com')).toHaveAttribute('dir', 'ltr');
  expectHebrew(['SEC_CONTACT=Your Name you@example.com']);
});

test('the glossary shows the English term beside the Hebrew one', () => {
  hebrew(<GlossaryList entries={getGlossary('he')} />);
  expect(screen.getByRole('heading', { name: 'מכפיל רווח P/E' })).toBeInTheDocument();
});
