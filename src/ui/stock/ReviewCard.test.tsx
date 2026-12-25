import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { sampleReview } from '@/fixtures/review';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { ReviewCard } from './ReviewCard';

const review = sampleReview('Q3 FY27', 'en');
const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
const answer = (stored: unknown, written: () => Promise<Response> = async () => Response.json(review)) =>
  fetchMock.mockReset().mockImplementation(async (_url, init) => (init?.method === 'POST' ? written() : Response.json(stored)));
beforeEach(() => { answer(null); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => vi.unstubAllGlobals());

const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');
const show = () => render(<LanguageProvider lang="en"><ReviewCard ticker="NVDA" /></LanguageProvider>);
const button = () => screen.getByRole('button', { name: 'Summarize the reports with AI' });

test('asks the AI only when the button is pressed, and leads to the charts', async () => {
  show();
  await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/company/NVDA/review?lang=en'));
  expect(posts()).toEqual([]);
  await userEvent.click(button());
  expect(await screen.findByText(review.summary)).toBeInTheDocument();
  expect(posts()).toEqual([['/api/company/NVDA/review', expect.objectContaining({ body: '{"lang":"en"}' })]]);
  expect(screen.getByRole('link', { name: 'Growth' })).toHaveAttribute('href', '#growth');
  expect(screen.getByText(/^Written by sample from the results of Q3 FY27, /)).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});

test('a stored summary shows at once, without a request to the AI, and a missing part has no heading', async () => {
  answer({ ...review, sections: { growth: 'Up.' }, watchFor: null });
  show();
  expect(await screen.findByText('Up.')).toBeInTheDocument();
  expect(screen.queryByText('Profitability')).toBeNull();
  expect(posts()).toEqual([]);
});

test('says why there is no summary, and can be asked again', async () => {
  answer(null, async () => Response.json({ error: 'no_gemini_key' }, { status: 503 }));
  show();
  await userEvent.click(button());
  expect(await screen.findByRole('alert')).toHaveTextContent('Add GEMINI_API_KEY to .env.local');
  answer(null, async () => new Response('<html>', { status: 500 }));
  await userEvent.click(button());
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('could not be loaded'));
  answer(null);
  await userEvent.click(button());
  expect(await screen.findByText(review.summary)).toBeInTheDocument();
});

test.each([['strong', 'Strong results', 'text-pos'], ['mixed', 'Mixed results', 'text-warn'], ['weak', 'Weak results', 'text-neg']])('%s results have their colour', async (state, label, colour) => {
  answer({ ...review, state });
  show();
  expect(await screen.findByText(label)).toHaveClass(colour);
});
