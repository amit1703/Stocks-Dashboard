import { render, screen } from '@testing-library/react';
import { CompanyNotFoundError, getCompanyPage } from '@/src/server/company';
import { UpstreamUnavailableError } from '@/src/server/live';
import { loadSamplePage } from '@/fixtures';
import NotFound from './not-found';
import StockPage from './page';

const params = vi.hoisted(() => ({ ticker: 'zzzz' }));
vi.mock('next/navigation', () => ({
  notFound: () => { throw new Error('NEXT_NOT_FOUND'); },
  useParams: () => params,
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/stock/ZZZZ', useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/src/server/company', async (original) => ({
  ...(await original<typeof import('@/src/server/company')>()),
  getCompanyPage: vi.fn(),
}));

const open = (ticker: string) => StockPage({ params: Promise.resolve({ ticker }) });

afterEach(() => vi.unstubAllGlobals());

test('shows the header, the notices and the controls of the company in the address', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(
    url.startsWith('/api/news') ? { stories: [], translations: {} } : url.includes('/review') ? null : [])));
  const page = loadSamplePage('NBIS')!;
  vi.mocked(getCompanyPage).mockResolvedValue(page);
  render(await open('nbis'));
  expect(getCompanyPage).toHaveBeenLastCalledWith('NBIS');
  expect(screen.getByRole('heading', { level: 1, name: 'NBIS Nebius Group N.V.' })).toBeInTheDocument();
  expect(screen.getByText(page.notices[0].text)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Annual' })).toBeInTheDocument();
  await screen.findByRole('button', { name: 'Add to watchlist' });
  expect(screen.getByRole('button', { name: 'Summarize the reports with AI' })).toBeInTheDocument();
});

test('an unknown ticker goes to the not found page', async () => {
  vi.mocked(getCompanyPage).mockRejectedValue(new CompanyNotFoundError('ZZZZ'));
  await expect(open('zzzz')).rejects.toThrow('NEXT_NOT_FOUND');
});

test('any other failure is not reported as an unknown ticker', async () => {
  vi.mocked(getCompanyPage).mockRejectedValue(new Error('SEC unreachable'));
  await expect(open('NVDA')).rejects.toThrow('SEC unreachable');
});

test('a missing SEC contact shows how to set it', async () => {
  vi.mocked(getCompanyPage).mockRejectedValue(new UpstreamUnavailableError('sec_contact_missing', null));
  render(await open('NVDA'));
  expect(screen.getByRole('heading', { name: 'One setting is missing' })).toBeInTheDocument();
  expect(screen.getByText('SEC_CONTACT=Your Name you@example.com')).toBeInTheDocument();
});

test('the not found page names the ticker and offers a search', () => {
  render(<NotFound />);
  expect(screen.getByText('We could not find "ZZZZ". Check the symbol and try again.')).toBeInTheDocument();
  expect(screen.getByPlaceholderText('Search ticker or company')).toBeInTheDocument();
});
