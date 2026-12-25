import { render, screen } from '@testing-library/react';
import { sampleInteresting } from '@/fixtures/technical/sampleInteresting';
import TechnicalPage from './page';

afterEach(() => vi.unstubAllGlobals());

test('Technical opens with the interesting charts', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json(url.includes('watchlist') ? [] : sampleInteresting())));
  render(<TechnicalPage />);
  expect(screen.getByRole('heading', { level: 1, name: 'Interesting charts' })).toBeInTheDocument();
  expect((await screen.findAllByRole('link'))[0]).toHaveAttribute('href', expect.stringMatching(/^\/technical\/[A-Z]+\?view=setup$/));
});
