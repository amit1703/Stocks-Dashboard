import { render, screen } from '@testing-library/react';
import { listWatchlist } from '@/src/server/watchlist';
import { RememberStock } from '@/src/ui/shell/RememberStock';
import FundamentalsPage from './stock/page';

const cookie = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (name: string) => (name === 'last_stock' && cookie.value ? { value: cookie.value } : undefined) }),
}));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => { throw new Error(`redirect ${path}`); },
  usePathname: () => '/stock', useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/src/server/watchlist', () => ({ listWatchlist: vi.fn() }));

const watch = (...tickers: string[]) => vi.mocked(listWatchlist).mockResolvedValue(
  tickers.map((ticker) => ({ ticker, name: ticker, price: null, revenueGrowthYoY: null })));
beforeEach(() => { cookie.value = undefined; });

test('Fundamentals opens the stock that was open last', async () => {
  cookie.value = 'TSM';
  watch('NVDA');
  await expect(FundamentalsPage()).rejects.toThrow('redirect /stock/TSM');
});

test('before that, it opens the first stock of the watchlist', async () => {
  watch('NVDA', 'NBIS');
  await expect(FundamentalsPage()).rejects.toThrow('redirect /stock/NVDA');
});

test('with an empty watchlist it offers a search', async () => {
  watch();
  render(await FundamentalsPage());
  expect(screen.getByRole('heading', { level: 1, name: 'Fundamentals' })).toBeInTheDocument();
  expect(screen.getByRole('combobox')).toBeInTheDocument();
});

test('the page of a stock remembers it', () => {
  render(<RememberStock ticker="BF/B" />);
  expect(document.cookie).toContain('last_stock=BF%2FB');
});
