import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import sample from '@/fixtures/news.json';
import ai from '@/fixtures/news-ai.json';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { stripIsolates } from '@/src/i18n/bidi';
import { NewsPanel } from './NewsPanel';

const respond = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body }) as Response;
const off = { enabled: false, summary: null, translations: {}, more: false, note: 'Add GEMINI_API_KEY to .env.local to see AI summaries and Hebrew headlines.' };
const answer = (aiBody: unknown) => async (url: string) => respond(url.startsWith('/api/news/ai') ? aiBody : sample);
const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(answer(off));
beforeEach(() => { fetchMock.mockReset().mockImplementation(answer(off)); vi.stubGlobal('fetch', fetchMock); });
afterEach(() => vi.unstubAllGlobals());

test('shows what is new apart from what is earlier, with source and link', async () => {
  render(<NewsPanel />);
  const fresh = await screen.findByRole('region', { name: 'New since your last visit' });
  expect(within(fresh).getByRole('link', { name: /Nvidia supplier expands/ })).toHaveAttribute('href', 'https://example.com/packaging');
  expect(within(fresh).getByText('Also in 1 more')).toBeInTheDocument();
  expect(within(screen.getByRole('region', { name: 'Earlier' })).getByText(/FOMC statement/)).toBeInTheDocument();
  expect(screen.getByText('MarketWatch: Could not be reached.')).toBeInTheDocument();
});

test('filters by subject', async () => {
  render(<NewsPanel />);
  await userEvent.click(await screen.findByRole('button', { name: 'Macro' }));
  expect(screen.getByText(/FOMC statement/)).toBeInTheDocument();
  expect(screen.queryByText(/Nvidia supplier expands/)).toBeNull();
  expect(screen.queryByText(/Quarterly report/)).toBeNull();
});

test('Refresh forces an update, and a failure keeps the news on the screen', async () => {
  render(<NewsPanel />);
  const button = await screen.findByRole('button', { name: 'Refresh' });
  fetchMock.mockImplementation(async () => respond(null, false));
  await userEvent.click(button);
  expect(fetchMock).toHaveBeenCalledWith('/api/news', expect.objectContaining({ method: 'POST', body: '{"force":true}' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be updated');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  expect(screen.getByText(/FOMC statement/)).toBeInTheDocument();
});

test('without a key the news shows as before, with one line on how to add summaries', async () => {
  render(<NewsPanel />);
  expect(await screen.findByText(/Add GEMINI_API_KEY/)).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Summary' })).toBeNull();
});

test('each filter shows its own summary, with links to the sources', async () => {
  fetchMock.mockImplementation(answer(ai.en));
  render(<NewsPanel />);
  const summary = await screen.findByRole('region', { name: 'Summary' });
  expect(within(summary).getByText(/adding chip packaging capacity/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Macro' }));
  expect(within(summary).queryByText(/adding chip packaging capacity/)).toBeNull();
  expect(within(summary).getByRole('link', { name: 'MarketWatch: Sample: Senate debates chip export bill' })).toHaveAttribute('href', 'https://example.com/export-bill');
});

test('in Hebrew the headlines are translated, and the original is one press away', async () => {
  fetchMock.mockImplementation(answer(ai.he));
  render(<LanguageProvider lang="he"><NewsPanel /></LanguageProvider>);
  const headline = (text: RegExp) => screen.queryAllByRole('link').some((link) => text.test(stripIsolates(link.textContent ?? '')));
  await waitFor(() => expect(headline(/ספקית של Nvidia מרחיבה/)).toBe(true));
  await userEvent.click(screen.getByRole('button', { name: 'להציג את המקור' }));
  expect(headline(/ספקית של Nvidia מרחיבה/)).toBe(false);
  expect(headline(/Nvidia supplier expands/)).toBe(true);
});

test('asks again while the server has more to translate, and says that it is translating', async () => {
  let left = 2;
  let release = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  fetchMock.mockImplementation(async (url, init) => {
    if (!url.startsWith('/api/news/ai')) return respond(sample);
    if (init?.method !== 'POST') return respond({ ...ai.he, translations: {}, more: true });
    if (url.includes('part=headlines')) { await gate; return respond({ ...ai.he, more: left-- > 0 }); }
    return respond({ ...ai.he, translations: {}, more: true });
  });
  render(<LanguageProvider lang="he"><NewsPanel /></LanguageProvider>);
  expect(await screen.findByText('מתרגם כותרות…')).toBeInTheDocument();
  release();
  await waitFor(() => expect(screen.queryByText('מתרגם כותרות…')).toBeNull());
  expect(fetchMock.mock.calls.filter(([url]) => url === '/api/news/ai?lang=he&part=headlines')).toHaveLength(3);
});

describe('beside the watchlist', () => {
  const many = { ...sample, stories: Array.from({ length: 8 }, (_, i) => ({ ...sample.stories[0], id: `s${i}`, title: `Story ${i}`, tickers: ['NVDA'], isNew: true })) };

  test('it shows five stories of a section and leads to the full page for the rest', async () => {
    fetchMock.mockImplementation(async (url) => respond(url.startsWith('/api/news/ai') ? off : many));
    render(<NewsPanel beside />);
    expect(await screen.findByText('Story 4')).toBeInTheDocument();
    expect(screen.queryByText('Story 5')).toBeNull();
    expect(screen.getByRole('link', { name: 'All news' })).toHaveAttribute('href', '/news');
    expect(screen.getByRole('link', { name: 'Show 3 more' })).toHaveAttribute('href', '/news');
  });

  test('the full page opens on the same filter', async () => {
    render(<NewsPanel beside />);
    await userEvent.click(await screen.findByRole('button', { name: 'Macro' }));
    expect(screen.getByRole('link', { name: 'All news' })).toHaveAttribute('href', '/news?about=macro');
  });
});

test('the full page starts on the filter of its address and has no link to itself', async () => {
  render(<NewsPanel initialFilter="macro" />);
  expect(await screen.findByRole('button', { name: 'Macro' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('link', { name: 'All news' })).toBeNull();
});
