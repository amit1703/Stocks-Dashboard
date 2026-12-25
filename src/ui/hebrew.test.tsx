import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import StockError from '@/app/stock/[ticker]/error';
import StockLoading from '@/app/stock/[ticker]/loading';
import StockNotFound from '@/app/stock/[ticker]/not-found';
import { SetupNeeded } from '@/src/ui/shell/SetupNeeded';
import { StockView } from '@/app/stock/[ticker]/StockView';
import { loadSamplePage, SAMPLE_TICKERS } from '@/fixtures';
import { assessStrength } from '@/src/strength/strength';
import { getGlossary } from '@/src/explain/terms';
import { stripIsolates } from '@/src/i18n/bidi';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { sampleReview } from '@/fixtures/review';
import news from '@/fixtures/news.json';
import newsAi from '@/fixtures/news-ai.json';
import { NewsPanel } from './news/NewsPanel';
import { CompanyHeader } from './shell/CompanyHeader';
import { GlossaryList } from './shell/GlossaryList';
import { Notices } from './shell/Notices';
import { SearchBox } from './shell/SearchBox';
import { WatchlistPanel } from './shell/WatchlistPanel';
import { ChartPage } from './stock/ChartPage';
import { ChartTooltip } from './stock/ChartTooltip';
import { cardsInOrder } from './stock/groups';
import { ReviewCard } from './stock/ReviewCard';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useParams: () => ({ ticker: 'zzzz' }), usePathname: () => '/', useSearchParams: () => new URLSearchParams() }));

const hebrew = (ui: ReactElement) => render(<LanguageProvider lang="he">{ui}</LanguageProvider>);
const serve = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => Response.json(body, { status })));
beforeEach(() => { serve([]); localStorage.clear(); });
afterEach(() => vi.unstubAllGlobals());

// What stays in Latin letters: currencies, scales, source names, tickers and settings. The stock page has no English abbreviations.
const LATIN = /\b(?:USD|TWD|SEC|Alpha Vantage|Finnhub|API|Nebius|Yandex|ZZZZ|SEC_CONTACT|GEMINI_API_KEY|AI|\.?env\.local)\b|\d[BMTKx]\b/g;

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
  hebrew(<><CompanyHeader page={page} /><Notices notices={page.notices} /><StockView page={page} strength={assessStrength(page, new Date('2026-12-24T12:00:00.000Z'))} /></>);
  await screen.findByRole('button', { name: 'הוספה למעקב' });
  expectHebrew([ticker, page.company.name]);
  await userEvent.click(screen.getByRole('button', { name: 'שנתי' }));
  expectHebrew([ticker, page.company.name]);
  expect(screen.getAllByRole('link', { name: /^הסבר מלא/ }).length).toBeGreaterThan(0);
});

test.each(SAMPLE_TICKERS)('%s: the page of every chart has no English left, in both views', async (ticker) => {
  const page = loadSamplePage(ticker)!;
  const allowed = [ticker, page.company.name];
  for (const { id } of cardsInOrder(page.annual.cards)) {
    const { unmount } = hebrew(<ChartPage page={page} cardId={id} />);
    expect(screen.getByText('איך מחשבים')).toBeInTheDocument();
    expectHebrew(allowed);
    await userEvent.click(screen.getByRole('button', { name: 'שנתי' }));
    expectHebrew(allowed);
    unmount();
    localStorage.clear();   // the next chart starts quarterly again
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
  serve([{ ticker: 'NVDA', name: 'NVIDIA Corp', priceTrend: [1, 2, 3], revenueGrowthYoY: 1.03, nextReport: { date: '2027-02-24', estimated: true },
    price: { value: 212.4, currency: 'USD', asOf: '2026-12-23T00:00:00.000Z', change: 0.01, high52w: 220, low52w: 90, source: 'yahoo' } }]);
  const filled = hebrew(<WatchlistPanel />);
  await screen.findByRole('link', { name: 'טכני NVDA' });
  // The row still has its period and growth label as reports write them.
  const row = ['NVDA', 'NVIDIA Corp', 'Q3 FY27', '(YoY)'];
  expectHebrew(row);
  serve({}, 500);
  await userEvent.click(screen.getByRole('button', { name: /NVDA/ }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expectHebrew(row);
  filled.unmount();
  hebrew(<WatchlistPanel />);
  await screen.findByRole('alert');
  expectHebrew();
});

const PUBLISHED = [...news.stories, ...news.filings].flatMap((s) => [s.publisher, s.summary, ...s.tickers, ...(s.publisher === 'SEC' ? [s.title.split(':')[0]] : [s.title]),
  ...s.others.flatMap((o) => [o.publisher, o.title])]).filter(Boolean).concat(news.sources.map((s) => s.name), '(10-Q)', '(6-K)');
const serveNews = (ai: unknown) => vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(url.startsWith('/api/news/ai') ? ai : news)));

test('the news screen is in Hebrew, and without a key headlines stay as published', async () => {
  serveNews({ enabled: false, summary: null, translations: {}, more: false, note: 'Add GEMINI_API_KEY to .env.local to see AI summaries and Hebrew headlines.' });
  hebrew(<NewsPanel />);
  await screen.findByText(/GEMINI_API_KEY/);
  expectHebrew(PUBLISHED);
  const headline = screen.getByText(news.stories.find((s) => s.publisher !== 'SEC')!.title);
  expect(headline).toHaveAttribute('dir', 'ltr');
});

test('with a key, summaries and headlines are in Hebrew too', async () => {
  serveNews(newsAi.he);
  hebrew(<NewsPanel />);
  await screen.findByRole('region', { name: 'סיכום' });
  expectHebrew([...PUBLISHED, 'Nvidia', 'FOMC']);
  expect(screen.getAllByText(/מרחיבה את כושר/)[0]).toHaveAttribute('dir', 'rtl');
});

test.each([[[], 200], [{}, 500], [{ error: 'sec_contact_missing' }, 503]])('the search box is in Hebrew after %j', async (body, status) => {
  serve(body, status);
  hebrew(<SearchBox />);
  await userEvent.type(screen.getByRole('combobox'), 'qq');
  expectHebrew();
  await waitFor(() => expect(screen.getByRole('status')).not.toHaveTextContent('מחפש'));
  expectHebrew();
});

test('the AI summary is in Hebrew, before and after it is written', async () => {
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => Response.json(init ? sampleReview('Q3 FY27', 'he') : null)));
  hebrew(<ReviewCard ticker="NVDA" />);
  expectHebrew();
  await userEvent.click(screen.getByRole('button'));
  await screen.findByText('מה לבדוק בדוח הבא');
  expectHebrew(['sample']);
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

test('the glossary is in Hebrew, with the English abbreviation under the text', () => {
  hebrew(<GlossaryList entries={getGlossary('he')} />);
  expect(screen.getByRole('heading', { name: 'מכפיל רווח' }).parentElement).toHaveTextContent('באנגלית: P/E');
});
