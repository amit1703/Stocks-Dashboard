import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { sampleReport, sampleReview } from '@/fixtures/review';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { ReviewCard } from './ReviewCard';

const review = { ...sampleReview('Q3 FY27', 'en'), ...sampleReport('en') };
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

test('the latest report stands in the summary, and the details behind it are folded', async () => {
  answer(review);
  show();
  expect(await screen.findByRole('heading', { name: 'What happened in the latest report' })).toBeInTheDocument();
  expect(screen.getByText('(above expectations)').closest('li')).toHaveTextContent('Revenue: $2.1B, expected $2.0B (above expectations)');
  expect(screen.getByText('(below expectations)').closest('li')).toHaveTextContent('EPS, as analysts count it: $0.48, expected $0.50');
  expect(screen.getByRole('link', { name: /The company's release, / })).toHaveAttribute('href', review.report!.release.url);
  const details = screen.getByText('More details').closest('details')!;
  expect(details.open).toBe(false);
  expect(details).toHaveTextContent('Sample: ARR');
  expect(details).toHaveTextContent('What it expects');
});

test('a summary without the report can ask for it, and says why it is missing', async () => {
  answer({ ...review, report: null, expectations: null }, async () => Response.json({ ...review, report: null, expectations: null, reportProblem: "The company's own report on these results could not be read." }));
  show();
  await userEvent.click(await screen.findByRole('button', { name: 'Add what the company said in its report' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be read');
  answer(null);
  await userEvent.click(screen.getByRole('button', { name: 'Add what the company said in its report' }));
  expect(await screen.findByText('More details')).toBeInTheDocument();
});
