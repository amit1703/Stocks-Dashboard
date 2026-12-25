import { render, screen } from '@testing-library/react';
import { loadOverlayContent } from '@/src/explain/technicalContent';
import LearnPage from './page';

vi.mock('@/src/i18n/server', () => ({ getLang: async () => 'en' }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('NEXT_NOT_FOUND'); } }));

const open = async (overlay: string, query = {}) =>
  render(await LearnPage({ params: Promise.resolve({ overlay }), searchParams: Promise.resolve(query) }));

test('shows the title and the five parts, and leads back to the list', async () => {
  const { container } = await open('levels');
  const { title, what, learnMore } = loadOverlayContent('levels');
  expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  for (const text of [what, ...Object.values(learnMore)]) expect(container).toHaveTextContent(text);
  expect(screen.getByRole('heading', { level: 2, name: 'The rule used here' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Back to Technical/ })).toHaveAttribute('href', '/technical');
});

test('leads back to the chart it was opened from', async () => {
  await open('levels', { ticker: 'NVDA', tf: '1h' });
  expect(screen.getByRole('link', { name: /Back to NVDA/ })).toHaveAttribute('href', '/technical/NVDA?tf=1h');
});

test.each(['nope', 'toString'])('an unknown name, %s, is not found', async (name) => {
  await expect(open(name)).rejects.toThrow('NEXT_NOT_FOUND');
});
