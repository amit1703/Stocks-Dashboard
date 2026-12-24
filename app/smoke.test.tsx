import { render, screen } from '@testing-library/react';
import news from '@/fixtures/news.json';
import newsAi from '@/fixtures/news-ai.json';
import Home from './page';

afterEach(() => vi.unstubAllGlobals());

test('home page shows the watchlist and the news', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(url === '/api/news' ? news : url.startsWith('/api/news/ai') ? newsAi.en : [])));
  render(<Home />);
  expect(screen.getByRole('heading', { name: 'Watchlist' })).toBeInTheDocument();
  expect(await screen.findByText('Your watchlist is empty. Search for a company to add it.')).toBeInTheDocument();
  expect(await screen.findByText(/Nvidia supplier expands/)).toBeInTheDocument();
});
