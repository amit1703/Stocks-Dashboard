import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { sampleOpinion } from '@/fixtures/technical/samplePage';
import { stripIsolates } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { OpinionCard } from './OpinionCard';

const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
beforeEach(() => { fetchMock.mockReset().mockImplementation(async () => Response.json(sampleOpinion)); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => vi.unstubAllGlobals());

const card = (ticker = 'NVDA', lang: Lang = 'en') => <LanguageProvider lang={lang}><OpinionCard ticker={ticker} /></LanguageProvider>;
const askButton = () => screen.getByRole('button', { name: 'Ask AI what would change it' });

test('asks only when the button is pressed, then shows the reading', async () => {
  render(card());
  expect(fetchMock).not.toHaveBeenCalled();
  await userEvent.click(askButton());
  expect(await screen.findByText(sampleOpinion.watchFor)).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/api/technical/NVDA/opinion', expect.objectContaining({ method: 'POST', body: '{"lang":"en"}' }));
  expect(screen.getByText(/^Written by sample from the figures of this page, .+\. Not advice\.$/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Ask again' })).toBeEnabled();
});

test('says that it is working, and cannot be pressed twice', async () => {
  let finish = (response: Response) => { void response; };
  fetchMock.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  render(card());
  await userEvent.click(askButton());
  expect(screen.getByRole('button', { name: 'Reading the figures…' })).toBeDisabled();
  finish(Response.json(sampleOpinion));
  expect(await screen.findByText(sampleOpinion.watchFor)).toBeInTheDocument();
});

test('without a key it says which one to add', async () => {
  fetchMock.mockImplementation(async () => Response.json({ error: 'no_gemini_key' }, { status: 503 }));
  render(card());
  await userEvent.click(askButton());
  expect(await screen.findByRole('alert')).toHaveTextContent('Add GEMINI_API_KEY to .env.local');
});

test('shows the message of an error, or a general one', async () => {
  fetchMock.mockImplementation(async () => Response.json({ error: 'gemini_failed', message: 'Gemini could not be reached.' }, { status: 502 }));
  render(card());
  await userEvent.click(askButton());
  expect(await screen.findByRole('alert')).toHaveTextContent('Gemini could not be reached.');
  for (const failure of [async () => new Response('<html>', { status: 500 }), async () => { throw new TypeError('Failed to fetch'); }]) {
    fetchMock.mockImplementation(failure);
    await userEvent.click(askButton());
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('The answer could not be loaded. Try again.'));
  }
});

test('a failure to ask again keeps the reading on the screen', async () => {
  render(card());
  await userEvent.click(askButton());
  fetchMock.mockImplementation(async () => new Response('', { status: 500 }));
  await userEvent.click(await screen.findByRole('button', { name: 'Ask again' }));
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.getByText(sampleOpinion.watchFor)).toBeInTheDocument();
});

test('a reading never stays under another stock or another language', async () => {
  const { rerender } = render(card());
  await userEvent.click(askButton());
  await screen.findByText(sampleOpinion.watchFor);
  rerender(card('AMD'));
  expect(screen.queryByText(sampleOpinion.watchFor)).toBeNull();
  await userEvent.click(askButton());
  await screen.findByText(sampleOpinion.watchFor);
  rerender(card('AMD', 'he'));
  expect(screen.queryByText(sampleOpinion.watchFor)).toBeNull();
});

test('in Hebrew: the labels, the error and the direction of the text', async () => {
  const watchFor = 'CCI עומד על 62.4, והמחיר מעל EMA 21.';
  fetchMock.mockImplementation(async () => Response.json({ ...sampleOpinion, watchFor, lang: 'he' }));
  render(card('NVDA', 'he'));
  await userEvent.click(screen.getByRole('button', { name: /AI/ }));
  const shown = await screen.findByText((text) => stripIsolates(text) === watchFor);
  expect(shown).toHaveAttribute('dir', 'rtl'); // also when the first word is in Latin letters
  expect(shown.textContent).toContain('\u206662.4\u2069');
  // The sample answers in English also here: an English sentence stays whole, in its own direction.
  fetchMock.mockImplementation(async () => Response.json(sampleOpinion));
  await userEvent.click(screen.getByRole('button'));
  expect(await screen.findByText(sampleOpinion.watchFor)).toHaveAttribute('dir', 'ltr');
  fetchMock.mockImplementation(async () => Response.json({ error: 'gemini_failed', message: 'Gemini could not be reached.' }, { status: 502 }));
  await userEvent.click(screen.getByRole('button'));
  expect(stripIsolates((await screen.findByRole('alert')).textContent!)).toBe('לא ניתן היה להתחבר ל-Gemini.');
});
