import { render, screen } from '@testing-library/react';
import WatchlistPage from './watchlist/page';

afterEach(() => vi.unstubAllGlobals());

test('the watchlist has a page of its own', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([])));
  render(<WatchlistPage />);
  expect(screen.getByRole('heading', { name: 'Watchlist' })).toBeInTheDocument();
  expect(await screen.findByText('Your watchlist is empty. Search for a company to add it.')).toBeInTheDocument();
});
