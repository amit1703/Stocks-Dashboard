import { render, screen } from '@testing-library/react';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import type { NewsStory } from '@/src/news/types';
import { CompanyNews } from './CompanyNews';

const story: NewsStory = {
  id: 'a', kind: 'article', publisher: 'a.com', title: 'Nvidia signs a deal', summary: '', url: 'https://a.com/deal',
  publishedAt: '2026-12-24T10:00:00.000Z', topics: [], tickers: ['NVDA'], isNew: false, others: [],
};
afterEach(() => vi.unstubAllGlobals());

test('shows each headline with its publisher and day, leading to the source', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ stories: [story], translations: {} })));
  render(<CompanyNews ticker="NVDA" />);
  expect(await screen.findByRole('link', { name: story.title })).toHaveAttribute('href', story.url);
  expect(screen.getByText('Dec 24')).toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(1);
});

test('in Hebrew the headline shows as published until its translation arrives', async () => {
  let answer: (response: Response) => void = () => {};
  vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => (init?.method === 'POST'
    ? new Promise<Response>((resolve) => { answer = resolve; }) : Promise.resolve(Response.json({ stories: [story], translations: {} })))));
  render(<LanguageProvider lang="he"><CompanyNews ticker="NVDA" /></LanguageProvider>);
  expect(await screen.findByRole('link', { name: story.title })).toHaveAttribute('dir', 'ltr');
  answer(Response.json({ stories: [story], translations: { a: { title: 'החברה חתמה על עסקה', summary: '' } } }));
  expect(await screen.findByRole('link', { name: 'החברה חתמה על עסקה' })).toHaveAttribute('dir', 'rtl');
});

test('says when there is no news, and when it could not be loaded', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ stories: [], translations: {} })));
  const { unmount } = render(<CompanyNews ticker="NVDA" />);
  expect(await screen.findByText(/^No news about this company/)).toBeInTheDocument();
  unmount();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({}, { status: 503 })));
  render(<CompanyNews ticker="NVDA" />);
  expect(await screen.findByText('The headlines could not be loaded.')).toBeInTheDocument();
});
