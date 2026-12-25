import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import sample from '@/fixtures/news.json';
import ai from '@/fixtures/news-ai.json';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { stripIsolates } from '@/src/i18n/bidi';
import { MESSAGES } from '@/src/i18n/messages';
import { NewsPanel } from './NewsPanel';

const respond = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body }) as Response;
const off = { enabled: false, summary: null, translations: {}, more: false, note: 'Add GEMINI_API_KEY to .env.local to see AI summaries and Hebrew headlines.' };
const mood = {
  indexes: [{ id: 'sp500', value: 7430.9, change: 0.0071, asOf: '2026-12-24T00:00:00.000Z', trend: [] }],
  vix: { value: 14.82, asOf: '2026-12-23T00:00:00.000Z', yearShare: 0.12 },
};
const answer = (aiBody: unknown) => async (url: string) => respond(url.startsWith('/api/news/ai') ? aiBody : url === '/api/market/mood' ? mood : sample);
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

test('without a summary the largest words say how much is new, and the name of the screen is the small title above them', async () => {
  render(<NewsPanel />);
  expect(await screen.findByText('2 new headlines since your last visit.')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('News');
  await userEvent.click(screen.getByRole('button', { name: 'Macro' }));
  expect(screen.getByText('Nothing new since your last visit.')).toBeInTheDocument();
});

test('with a summary its first point is the largest words, and the count is not shown', async () => {
  fetchMock.mockImplementation(answer(ai.en));
  render(<NewsPanel />);
  const [first, ...others] = within(await screen.findByRole('region', { name: 'Summary' })).getAllByRole('listitem');
  expect(first).toHaveClass('font-light');
  others.forEach((point) => expect(point).not.toHaveClass('font-light'));
  expect(screen.queryByText(/since your last visit\./)).toBeNull();
});

test.each([
  [0, true, 'אין כותרות חדשות מאז הביקור האחרון.'], [1, true, 'כותרת חדשה אחת מאז הביקור האחרון.'], [5, true, '5 כותרות חדשות מאז הביקור האחרון.'],
  [1, false, 'כותרת אחת מ-7 הימים האחרונים.'], [12, false, '12 כותרות מ-7 הימים האחרונים.'],
])('the count in Hebrew: %i, new %s', (count, isNew, sentence) => {
  expect(MESSAGES.he.newsCount(count, isNew)).toBe(sentence);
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
    if (!url.startsWith('/api/news/ai')) return respond(url === '/api/market/mood' ? mood : sample);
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

test('the page starts on the filter of its address', async () => {
  render(<NewsPanel initialFilter="macro" />);
  expect(await screen.findByRole('button', { name: 'Macro' })).toHaveAttribute('aria-pressed', 'true');
});

test('in Hebrew a story that is not translated reads from the left as a whole, and a translated one from the right', async () => {
  const [first] = Object.keys(ai.he.translations);
  fetchMock.mockImplementation(answer({ ...ai.he, translations: { [first]: ai.he.translations[first as keyof typeof ai.he.translations] } }));
  render(<LanguageProvider lang="he"><NewsPanel /></LanguageProvider>);
  await waitFor(() => expect(document.querySelectorAll('li[dir=rtl]').length).toBeGreaterThan(0));
  const untranslated = screen.getByText(/FOMC statement/).closest('li')!;
  expect(untranslated).toHaveAttribute('dir', 'ltr');
  expect(untranslated.querySelector('time')).toHaveAttribute('dir', 'rtl');   // a Hebrew date
});

test("'All' shows the state of the market with the day of each figure, and the other filters do not", async () => {
  render(<NewsPanel />);
  const row = await screen.findByRole('region', { name: 'The mood of the market' });
  expect(row).toHaveTextContent('+0.7%Dec 24');
  expect(row).toHaveTextContent('14.8Lower than on 88% of days in the past year · Dec 23');
  expect(within(row).getByText('Expected volatility (VIX)')).toBeInTheDocument();
  expect(row).toHaveTextContent('with their numbers on their own sites: Fear & Greed on CNN');
  expect(within(row).getByRole('link', { name: 'Fear & Greed on CNN' })).toHaveAttribute('href', 'https://edition.cnn.com/markets/fear-and-greed');
  expect(within(row).getByRole('link', { name: 'Weekly investor survey by AAII' })).toHaveAttribute('href', 'https://www.aaii.com/sentimentsurvey');
  await userEvent.click(screen.getByRole('button', { name: 'Macro' }));
  expect(screen.queryByRole('region', { name: 'The mood of the market' })).toBeNull();
});

test('in Hebrew a translation that failed says why, and one press tries again', async () => {
  const reason = 'Gemini answered in English instead of Hebrew.';
  fetchMock.mockImplementation(answer({ ...ai.he, summary: null, translations: {}, more: false, failed: { summary: reason, headlines: reason } }));
  render(<LanguageProvider lang="he"><NewsPanel /></LanguageProvider>);
  await screen.findByText(/חלק מהכותרות עדיין באנגלית/);
  const failure = await screen.findByText(/לא ניתן היה לכתוב את סיכום/); // the two parts answer in any order
  expect(stripIsolates(failure.textContent ?? '')).toContain('Gemini ענה באנגלית במקום בעברית.');
  fetchMock.mockImplementation(answer(ai.he));
  await userEvent.click(within(failure).getByRole('button', { name: 'לנסות שוב' }));
  await waitFor(() => expect(screen.queryByText(/חלק מהכותרות עדיין באנגלית/)).toBeNull());
  await waitFor(() => expect(fetchMock.mock.calls.map(([url]) => url)).toContain('/api/news/ai?lang=he&part=summary&retry=1'));
});

test('in Hebrew a headline that came on the screen without a translation is asked for, and marked until it arrives', async () => {
  const untranslated = { ...ai.he, translations: {}, english: ['sample-4'] };
  let release = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  fetchMock.mockImplementation(async (url, init) => {
    if (init?.method === 'POST' && init.body && url.includes('part=headlines')) { await gate; return respond({ ...ai.he, english: ['sample-4'] }); }
    return answer(untranslated)(url);
  });
  render(<LanguageProvider lang="he"><NewsPanel /></LanguageProvider>);
  await waitFor(() => expect(fetchMock.mock.calls.filter(([, init]) => typeof init?.body === 'string' && init.body.includes('ids')).map(([, init]) => init!.body)).toEqual(
    expect.arrayContaining([expect.stringContaining('sample-2'), expect.stringContaining('sample-3')])));
  expect(screen.getAllByText('ממתין לתרגום…')).toHaveLength(2);
  expect(screen.getByText('באנגלית, כמו שפורסם')).toBeInTheDocument();
  release();
  await waitFor(() => expect(screen.queryByText('ממתין לתרגום…')).toBeNull());
});
