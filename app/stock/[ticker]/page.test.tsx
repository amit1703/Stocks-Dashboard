import { render, screen } from '@testing-library/react';
import { CompanyNotFoundError, getCompanyPage } from '@/src/server/company';
import NotFound from './not-found';
import StockPage from './page';

const params = vi.hoisted(() => ({ ticker: 'zzzz' }));
vi.mock('next/navigation', () => ({
  notFound: () => { throw new Error('NEXT_NOT_FOUND'); },
  useParams: () => params,
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/src/server/company', async (original) => ({
  ...(await original<typeof import('@/src/server/company')>()),
  getCompanyPage: vi.fn(),
}));

const open = (ticker: string) => StockPage({ params: Promise.resolve({ ticker }) });

test('an unknown ticker goes to the not found page', async () => {
  vi.mocked(getCompanyPage).mockRejectedValue(new CompanyNotFoundError('ZZZZ'));
  await expect(open('zzzz')).rejects.toThrow('NEXT_NOT_FOUND');
});

test('any other failure is not reported as an unknown ticker', async () => {
  vi.mocked(getCompanyPage).mockRejectedValue(new Error('SEC unreachable'));
  await expect(open('NVDA')).rejects.toThrow('SEC unreachable');
});

test('the not found page names the ticker and offers a search', () => {
  render(<NotFound />);
  expect(screen.getByText('We could not find "ZZZZ". Check the symbol and try again.')).toBeInTheDocument();
  expect(screen.getByPlaceholderText('Search ticker or company')).toBeInTheDocument();
});
