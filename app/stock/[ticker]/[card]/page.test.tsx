import { render, screen } from '@testing-library/react';
import { loadSamplePage } from '@/fixtures';
import { CompanyNotFoundError, getCompanyPage } from '@/src/server/company';
import { UpstreamUnavailableError } from '@/src/server/live';
import ChartRoute from './page';

vi.mock('next/navigation', () => ({
  notFound: () => { throw new Error('NEXT_NOT_FOUND'); },
  useSearchParams: () => new URLSearchParams(location.search),
  redirect: (to: string) => { throw new Error(`NEXT_REDIRECT ${to}`); },
}));
vi.mock('@/src/server/company', async (original) => ({
  ...(await original<typeof import('@/src/server/company')>()),
  getCompanyPage: vi.fn(),
}));

const open = (ticker: string, card: string) => ChartRoute({ params: Promise.resolve({ ticker, card }) });

test('shows the chart in the address, in the view the address asks for', async () => {
  vi.mocked(getCompanyPage).mockResolvedValue(loadSamplePage('NVDA')!);
  history.replaceState(null, '', '/stock/nvda/capex?view=annual');
  render(await open('nvda', 'capex'));
  expect(getCompanyPage).toHaveBeenLastCalledWith('NVDA');
  expect(screen.getByRole('heading', { level: 1, name: 'Capex' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Annual' })).toHaveAttribute('aria-pressed', 'true');
});

test.each(['nonsense', 'inventory'])('a chart the company does not have leads to its page: %s', async (card) => {
  vi.mocked(getCompanyPage).mockResolvedValue(loadSamplePage('SNOW')!);
  await expect(open('snow', card)).rejects.toThrow('NEXT_REDIRECT /stock/SNOW');
});

test('an unknown ticker goes to the not found page', async () => {
  vi.mocked(getCompanyPage).mockRejectedValue(new CompanyNotFoundError('ZZZZ'));
  await expect(open('zzzz', 'revenue')).rejects.toThrow('NEXT_NOT_FOUND');
});

test('a missing SEC contact shows how to set it', async () => {
  vi.mocked(getCompanyPage).mockRejectedValue(new UpstreamUnavailableError('sec_contact_missing', null));
  render(await open('NVDA', 'revenue'));
  expect(screen.getByRole('heading', { name: 'One setting is missing' })).toBeInTheDocument();
});
