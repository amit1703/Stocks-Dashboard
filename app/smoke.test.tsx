import { render, screen } from '@testing-library/react';
import Home from './page';

afterEach(() => vi.unstubAllGlobals());

test('home page shows the app name as its heading, and the watchlist', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([])));
  render(<Home />);
  expect(screen.getByRole('heading', { name: 'Fundamentals' })).toBeInTheDocument();
  expect(await screen.findByText('Your watchlist is empty. Search for a company to add it.')).toBeInTheDocument();
});
