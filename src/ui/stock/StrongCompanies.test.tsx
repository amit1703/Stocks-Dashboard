import { render, screen, waitFor, within } from '@testing-library/react';
import { sampleInteresting } from '@/fixtures/technical/sampleInteresting';
import { stripIsolates } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import type { CheckedCompany } from '@/src/strength/types';
import { StrongCompanies } from './StrongCompanies';

const NVDA: CheckedCompany = {
  ticker: 'NVDA', name: 'NVIDIA', period: 'Q3 FY27', revenueTrend: [1, null, 3], growth: 1.032,
  margin: { metric: 'operatingMargin', value: 0.661 }, freeCashFlow: 148.7e9, cash: 60e9, netCash: 21.1e9, currency: 'USD', concerns: [], obstacles: [],
  checks: { growth: 'passed', margin: 'passed', cashFlow: 'passed', debt: 'passed' },
};
const META: CheckedCompany = { ...NVDA, ticker: 'META', name: 'Meta', growth: 0.261, netCash: -1.2e9,
  margin: { metric: 'netMargin', value: 0.3 }, concerns: ['growsSlower', 'marginDown', 'cashFlowTurned'] };
const PLTR: CheckedCompany = { ...NVDA, ticker: 'PLTR', name: 'Palantir', cash: 7.2e9, netCash: null };
const others: CheckedCompany[] = [
  { ...NVDA, ticker: 'IBM', name: 'IBM', obstacles: [{ kind: 'failed', check: 'growth' }, { kind: 'failed', check: 'debt' }] },
  { ...NVDA, ticker: 'APP', name: 'AppLovin', obstacles: [{ kind: 'missing', check: 'cashFlow' }] },
  { ...NVDA, ticker: 'TSM', name: 'TSMC', obstacles: [{ kind: 'outdated' }] },
];
const serve = (body: unknown, status = 200, charts: unknown = null) => vi.stubGlobal('fetch', vi.fn(async (url: string) => {
  if (url === '/api/watchlist/tickers') return Response.json(['NVDA']);
  if (url.startsWith('/api/technical/interesting')) return charts ? Response.json(charts) : new Response(null, { status: 500 });
  return Response.json(body, { status });
}));
const show = (lang: Lang = 'en') => render(<LanguageProvider lang={lang}><StrongCompanies /></LanguageProvider>);
const item = async (ticker: string) => (await screen.findByText(ticker)).closest('a')!;
afterEach(() => vi.unstubAllGlobals());

test('a company shows its growth, margin, cash flow and cash against debt, and opens its fundamentals', async () => {
  serve({ strong: [NVDA], others: [], failed: [] });
  show();
  const link = await item('NVDA');
  expect(link).toHaveAttribute('href', '/stock/NVDA');
  for (const text of ['66.1%Operating margin', '$148.7BFree cash flow', '$21.1BCash minus debt']) expect(link).toHaveTextContent(text);
  expect(within(link).getByRole('img', { name: 'Revenue over the last periods, up to Q3 FY27' })).toBeInTheDocument();
  expect(link).toHaveTextContent('+103.2%revenue growth in a year');
  expect(link).not.toHaveTextContent('slowing');
});

test('a company whose chart shows something now says what, and the list does not wait for it', async () => {
  serve({ strong: [NVDA, META], others: [], failed: [] }, 200, sampleInteresting());
  show();
  await waitFor(async () => expect(await item('NVDA')).toHaveTextContent('On the chart: Breakout'));
  expect(await item('META')).not.toHaveTextContent('On the chart');
});

test('what is weaker is said in a few words, and a company without reported debt shows its cash', async () => {
  serve({ strong: [META, PLTR], others: [], failed: ['AMD'] });
  show();
  const meta = await item('META');
  expect(meta).toHaveTextContent('Growth is slowing · Margin is down · Cash flow was negative last quarter');
  expect(meta).toHaveTextContent('30.0%Net margin, not operating');
  expect(meta).toHaveTextContent('-$1.2BCash minus debt');
  expect(await item('PLTR')).toHaveTextContent('$7.2BCash, no reported debt');
  expect(screen.getByText(/No figures for: AMD/)).toBeInTheDocument();
});

test('a company in the watchlist is marked, and another can be added from its row', async () => {
  serve({ strong: [NVDA, META], others: [], failed: [] });
  show();
  expect(await screen.findByRole('button', { name: 'Remove NVDA from watchlist' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add META to watchlist' }).closest('a')).toBeNull();
});

test('companies that did not pass are named with the reason, and folded away', async () => {
  serve({ strong: [], others, failed: [] });
  show();
  const section = (await screen.findByText('Checked, but not on the list (3)')).closest('details')!;
  expect(section.open).toBe(false);
  section.open = true;
  expect(within(section).getAllByRole('link').map((a) => a.textContent)).toEqual([
    'IBMRevenue growth is below 10% and debt is high next to its cash flow.', 'AppLovinNo figure for free cash flow.',
    'TSMCThe latest figures available are too old.']);
  expect(screen.getByText('No company passes all the checks right now.')).toBeInTheDocument();
});

test('a failure and a missing setting are told apart', async () => {
  serve({}, 500);
  const { unmount } = show();
  expect(await screen.findByRole('alert')).toHaveTextContent('not available right now');
  unmount();
  serve({ error: 'sec_contact_missing' }, 503);
  show();
  expect(await screen.findByRole('heading', { name: 'One setting is missing' })).toBeInTheDocument();
});

test('the screen has no English left in Hebrew, other than names and AI', async () => {
  serve({ strong: [NVDA, META, PLTR], others, failed: ['AMD'] });
  const { container } = show('he');
  expect(stripIsolates((await item('NVDA')).textContent!)).toContain('$21.1Bמזומן פחות חוב');
  const names = [NVDA, META, PLTR, ...others].flatMap((c) => [c.ticker, c.name]).concat('AMD', 'AI').sort((a, b) => b.length - a.length);
  const left = names.reduce((text, name) => text.replaceAll(name, ''), container.textContent!);
  expect(left.replace(/\d[BMT]/g, '')).not.toMatch(/[A-Za-z]/);
});
