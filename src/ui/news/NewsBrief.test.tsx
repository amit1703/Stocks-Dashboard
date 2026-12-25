import { render, screen } from '@testing-library/react';
import sample from '@/fixtures/news.json';
import ai from '@/fixtures/news-ai.json';
import { NewsBrief } from './NewsBrief';

const stories = Array.from({ length: 8 }, (_, i) => ({ ...sample.stories[0], id: `s${i}`, title: `Story ${i}`, others: [], isNew: i > 0 }));
function serve(aiBody: unknown, ok = true) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) =>
    new Response(JSON.stringify(url.startsWith('/api/news/ai') ? aiBody : { ...sample, stories }), { status: ok ? 200 : 500 })));
}
afterEach(() => vi.unstubAllGlobals());

test('shows the summary and five headlines, the new ones first, and leads to the page with the rest', async () => {
  serve(ai.en);
  render(<NewsBrief />);
  expect(await screen.findByRole('region', { name: 'Summary' })).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: /^Story \d$/ }).map((a) => a.textContent)).toEqual(['Story 1', 'Story 2', 'Story 3', 'Story 4', 'Story 5']);
  expect(screen.getByRole('link', { name: 'All news' })).toHaveAttribute('href', '/news');
});

test('has no filters, no older filings and nothing that opens the whole list', async () => {
  serve({ enabled: false, summary: null, translations: {}, more: false });
  render(<NewsBrief />);
  await screen.findByText('Story 1');
  expect(screen.queryByRole('button')).toBeNull();
  expect(screen.queryByText(/Older company filings/)).toBeNull();
  expect(screen.queryByText(/Show \d+ more/)).toBeNull();
});

test('says when the news could not be loaded', async () => {
  serve({}, false);
  render(<NewsBrief />);
  expect(await screen.findByRole('alert')).toHaveTextContent('The news could not be updated.');
});
