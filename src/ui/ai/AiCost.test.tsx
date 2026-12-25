import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LIMIT_REACHED, type SpendingPage } from '@/src/ai/spending';
import { stripIsolates } from '@/src/i18n/bidi';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { AiCost } from './AiCost';
import { AiNote } from './AiNote';

const PAGE: SpendingPage = {
  spent: 7.4, limit: 25, reached: false, since: '2026-12-25T18:00:00.000Z',
  parts: [{ part: 'videos', spent: 7.396 }, { part: 'headlines', spent: 0.004 }],
};
afterEach(() => vi.unstubAllGlobals());

function open(page: Partial<SpendingPage> = {}, lang: 'en' | 'he' = 'en') {
  let current = { ...PAGE, ...page };
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') current = { ...current, limit: JSON.parse(init.body as string).limit, reached: false };
    return Response.json(current);
  });
  vi.stubGlobal('fetch', fetch);
  render(<LanguageProvider lang={lang}><AiCost /></LanguageProvider>);
  return fetch;
}

test('shows what the AI cost this month out of the limit, by part, and that it is an estimate', async () => {
  open();
  expect(await screen.findByText('About ₪7.40 of ₪25')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual(['Investors’ videos₪7.40', 'Hebrew headlinesless than ₪0.01']);
  expect(screen.getByText(/an estimate.*Google/)).toBeInTheDocument();
  expect(screen.getByText(/December 25, 2026|Dec 25, 2026/)).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('at the limit it says what stopped, and a higher limit is saved', async () => {
  const fetch = open({ spent: 25.1, reached: true });
  expect(await screen.findByText(/Nothing new is sent/)).toBeInTheDocument();
  const input = screen.getByRole('spinbutton');
  await userEvent.clear(input);
  await userEvent.type(input, '40');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('About ₪25.10 of ₪40')).toBeInTheDocument();
  expect(fetch.mock.lastCall![1]).toMatchObject({ method: 'PUT', body: '{"limit":40}' });
  expect(screen.queryByText(/Nothing new is sent/)).not.toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Saved');
});

test('an empty limit cannot be saved', async () => {
  open();
  await userEvent.clear(await screen.findByRole('spinbutton'));
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
});

test('in Hebrew the page has no English besides names', async () => {
  open({ reached: true, unpriced: 'gemini-9' }, 'he');
  await screen.findByRole('spinbutton');
  expect(stripIsolates(document.body.textContent!).match(/[A-Za-z][\w-]*/g)!.filter((word) => !['AI', 'Google', 'gemini-9'].includes(word))).toEqual([]);
});

test('a note about the limit leads to where it is changed, and another note does not', () => {
  const { rerender } = render(<AiNote note={LIMIT_REACHED} />);
  expect(within(document.body).getByRole('link')).toHaveAttribute('href', '/ai-cost');
  rerender(<AiNote note="Gemini could not be reached." />);
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
