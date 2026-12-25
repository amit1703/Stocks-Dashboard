import { render, screen, within } from '@testing-library/react';
import { stripIsolates } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import type { CheckedCompany } from '@/src/strength/types';
import { StrongCompanies } from './StrongCompanies';

const NVDA: CheckedCompany = {
  ticker: 'NVDA', name: 'NVIDIA', period: 'Q3 FY27', revenueTrend: [1, null, 3], growth: 1.032,
  margin: { metric: 'operatingMargin', value: 0.661 }, freeCashFlow: 148.7e9, netCash: 21.1e9,
  reasons: ['marginUp', 'netCash'], concerns: [], obstacles: [],
};
const META: CheckedCompany = { ...NVDA, ticker: 'META', name: 'Meta', growth: 0.261, netCash: -1.2e9,
  margin: { metric: 'netMargin', value: 0.3 }, reasons: ['marginGood', 'debtCovered'], concerns: ['growsSlower', 'marginDown', 'cashFlowTurned'] };
const PLTR: CheckedCompany = { ...NVDA, ticker: 'PLTR', name: 'Palantir', netCash: null, reasons: ['marginUp'] };
const others: CheckedCompany[] = [
  { ...NVDA, ticker: 'IBM', name: 'IBM', reasons: [], obstacles: [{ kind: 'failed', check: 'growth' }, { kind: 'failed', check: 'debt' }] },
  { ...NVDA, ticker: 'APP', name: 'AppLovin', reasons: [], obstacles: [{ kind: 'missing', check: 'cashFlow' }] },
  { ...NVDA, ticker: 'TSM', name: 'TSMC', reasons: [], obstacles: [{ kind: 'outdated' }] },
];
const serve = (body: unknown, status = 200) => vi.stubGlobal('fetch', vi.fn(async () => Response.json(body, { status })));
const show = (lang: Lang = 'en') => render(<LanguageProvider lang={lang}><StrongCompanies /></LanguageProvider>);
const item = async (ticker: string) => (await screen.findByText(ticker)).closest('a')!;
afterEach(() => vi.unstubAllGlobals());

test('a company shows its growth and why it is here, and opens its fundamentals', async () => {
  serve({ strong: [NVDA], others: [], failed: [] });
  show();
  const link = await item('NVDA');
  expect(link).toHaveAttribute('href', '/stock/NVDA');
  expect(link).toHaveTextContent('Profitability is improving and there is more cash than debt.');
  expect(within(link).getByRole('img', { name: 'Revenue over the last periods, up to Q3 FY27' })).toBeInTheDocument();
  expect(within(link).getByText('+103.2%')).toBeInTheDocument();
  expect(link).not.toHaveTextContent('Weaker');
});

test('what is weaker is said plainly, and nothing is said about a debt that is not reported', async () => {
  serve({ strong: [META, PLTR], others: [], failed: ['AMD'] });
  show();
  const meta = await item('META');
  expect(meta).toHaveTextContent('Weaker: growth is slower than a year ago, profitability fell from the year before and free cash flow was negative in the latest quarter.');
  expect(await item('PLTR')).toHaveTextContent('Profitability is improving.');
  expect(screen.getByText(/No figures for: AMD/)).toBeInTheDocument();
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

test('the screen has no English left in Hebrew, other than names', async () => {
  serve({ strong: [NVDA, META, PLTR], others, failed: ['AMD'] });
  const { container } = show('he');
  expect(stripIsolates((await item('NVDA')).textContent!)).toContain('הרווחיות משתפרת ויש יותר מזומן מחוב.');
  const names = [NVDA, META, PLTR, ...others].flatMap((c) => [c.ticker, c.name]).concat('AMD').sort((a, b) => b.length - a.length);
  const left = names.reduce((text, name) => text.replaceAll(name, ''), container.textContent!);
  expect(left).not.toMatch(/[A-Za-z]/);
});
