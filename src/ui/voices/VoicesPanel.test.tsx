import { act, render, screen, within } from '@testing-library/react';
import { MESSAGES } from '@/src/i18n/messages';
import userEvent from '@testing-library/user-event';
import sample from '@/fixtures/voices.json';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import type { VoicesPage } from '@/src/voices/types';
import { VoicesPanel } from './VoicesPanel';

const page = sample as VoicesPage;
const empty: VoicesPage = { ...page, picture: null, stocks: [], people: [], waiting: 0 };
const answers = (...pages: VoicesPage[]) => {
  const mock = vi.fn(async (...args: [string, RequestInit?]) => { void args; return Response.json(pages.length > 1 ? pages.shift() : pages[0]); });
  vi.stubGlobal('fetch', mock);
  return mock;
};
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

test.each([
  ['en', [2, 1, 0], '2 bullish and 1 mixed in the videos of the last 10 days.'], ['en', [1, 1, 1], '1 bullish, 1 mixed and 1 bearish in the videos of the last 10 days.'],
  ['he', [2, 1, 0], '2 שוריים ואחד מעורב בסרטונים של 10 הימים האחרונים.'], ['he', [1, 0, 3], 'אחד שורי ו-3 דוביים בסרטונים של 10 הימים האחרונים.'],
  ['he', [0, 2, 0], '2 מעורבים בסרטונים של 10 הימים האחרונים.'], ['he', [0, 0, 0], ''],
] as const)('the largest words in %s for %j', (lang, [bullish, mixed, bearish], sentence) => {
  expect(MESSAGES[lang].voices.moodsTitle(bullish, mixed, bearish, 10).map(({ text }) => text).join('')).toBe(sentence);
});

test('shows the picture, and every opinion leads to its video and its stock', async () => {
  answers(page);
  render(<VoicesPanel />);
  const together = await screen.findByRole('region', { name: 'The general picture' });
  expect(within(together).getByText(/Spending on data centers/)).toBeInTheDocument();
  // The name of the screen is its small title, and the largest words are how the investors lean.
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Investors');
  expect(screen.getByText('2 bullish')).toHaveClass('text-pos');
  expect(screen.getByText('1 mixed')).toHaveClass('text-warn');
  const stocks = screen.getByRole('region', { name: 'Who thinks what' });
  expect(within(stocks).getByRole('link', { name: 'To the page of NVDA' })).toHaveAttribute('href', '/stock/NVDA');
  const credit = within(stocks).getAllByRole('link', { name: 'Watch Sample investor A: Sample video: chip stocks' })[0];
  expect(credit).toHaveAttribute('href', expect.stringContaining('&t=312s'));
  expect(credit).toHaveTextContent('Sample investor A, Dec 21');
  expect(screen.getByText(/Written by AI/)).toBeInTheDocument();
});

test('the table shows who thinks what, and a row opens to the reasons', async () => {
  const silent = { id: 'silent', name: { en: 'Silent One', he: 'שקט' }, channel: 'Silent', url: 'https://www.youtube.com/', videos: [] };
  answers({ ...page, people: [...page.people, silent] });
  render(<VoicesPanel />);
  const table = within(await screen.findByRole('table'));
  // Someone who said nothing has no column.
  expect(table.getAllByRole('columnheader')).toHaveLength(3);
  const cells = (name: RegExp) => within(table.getByRole('row', { name })).getAllByRole('cell').map((cell) => cell.textContent);
  expect(cells(/^The whole market/)).toEqual(['▲Bullish', '◆Mixed', '▲Bullish']);
  expect(cells(/^NVDA NVIDIA/)).toEqual(['▲Bullish', '◆Mixed', '–Did not say']);
  expect(table.getByText(/Strong results, but/)).toBeInTheDocument();
  await userEvent.click(table.getByRole('button', { name: /SNOW/ }));
  expect(table.getByText(/growth is slowing/)).toBeInTheDocument();
  expect(table.queryByText(/Strong results, but/)).not.toBeInTheDocument();
  table.getByRole('button', { name: /SNOW/ }).focus();
  await userEvent.keyboard('{Enter}');
  expect(table.queryByText(/growth is slowing/)).not.toBeInTheDocument();
});

test('what each one said is folded, and opens on the name', async () => {
  answers(page);
  render(<VoicesPanel />);
  const each = within(await screen.findByRole('region', { name: 'Each one on their own' }));
  const person = each.getByRole('heading', { name: 'Sample investor A' });
  const opinion = each.getByText('A rate cut in the spring would help growth stocks.');
  expect(opinion).not.toBeVisible();
  await userEvent.click(person);
  expect(opinion).toBeVisible();
});

test('is in Hebrew', async () => {
  answers(page);
  render(<LanguageProvider lang="he"><VoicesPanel /></LanguageProvider>);
  expect(await screen.findByRole('heading', { name: 'התמונה הכללית' })).toBeInTheDocument();
  expect(screen.getAllByText('שורי').length).toBeGreaterThan(0);
  expect(screen.queryByText(/Spending on data centers/)).not.toBeInTheDocument();
});

test('follows the work until it is done', async () => {
  vi.useFakeTimers();
  const mock = answers(empty, { ...empty, working: true, waiting: 3 }, page);
  render(<VoicesPanel />);
  await act(() => vi.advanceTimersByTimeAsync(10));
  expect(screen.getByText('Summarizing. 3 videos are waiting.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Checking…' })).toBeDisabled();
  await act(() => vi.advanceTimersByTimeAsync(5100));
  expect(screen.getByRole('region', { name: 'The general picture' })).toBeInTheDocument();
  const calls = mock.mock.calls.length;
  await act(() => vi.advanceTimersByTimeAsync(20_000));
  expect(mock).toHaveBeenCalledTimes(calls);
});

test('the button does not wait for the next check', async () => {
  const mock = answers(page);
  render(<VoicesPanel />);
  await userEvent.click(await screen.findByRole('button', { name: 'Check now' }));
  expect(mock.mock.calls.at(-1)![1]).toMatchObject({ method: 'POST', body: '{"force":true}' });
});

test('without a key it says what to add, and still lists the videos', async () => {
  answers({ ...page, enabled: false, picture: null, stocks: [], note: 'Add GEMINI_API_KEY to .env.local to see what is said in the videos.' });
  render(<VoicesPanel />);
  expect(await screen.findByText(/Add GEMINI_API_KEY/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Check now' })).not.toBeInTheDocument();
  expect(screen.getAllByText('2 videos')).toHaveLength(2);
});

test('says when it cannot be loaded', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 500 })));
  render(<VoicesPanel />);
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
});

/** Answers by method and path, and everything else with the page. */
function serve(routes: Record<string, () => Response>) {
  const mock = vi.fn(async (url: string, init?: RequestInit) => routes[`${init?.method ?? 'GET'} ${url}`]?.() ?? Response.json(page));
  vi.stubGlobal('fetch', mock);
  return mock;
}
const more: VoicesPage = { ...page, people: [...page.people, { id: 'UCnew', name: { en: 'New One', he: 'New One' }, channel: 'New One', url: 'https://www.youtube.com/channel/UCnew', videos: [] }] };

test('a pasted channel is added to the screen, and its cost is told', async () => {
  const mock = serve({ 'POST /api/voices/people': () => Response.json({ name: 'New One', waiting: 2, videosAMonth: 10, page: more }) });
  render(<LanguageProvider lang="he"><VoicesPanel /></LanguageProvider>);
  await userEvent.click(await screen.findByRole('button', { name: 'הוספת יוטיובר' }));
  const field = screen.getByRole('textbox', { name: 'קישור לערוץ יוטיוב' });
  expect(field).toHaveFocus();
  await userEvent.type(field, 'https://www.youtube.com/@NewOne{Enter}');
  expect(await screen.findByText(/2 סרטונים מהימים האחרונים מסוכמים עכשיו.*בערך 10 סרטונים בחודש/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'New One' })).toBeInTheDocument();
  expect(field).toHaveValue('');
  expect(JSON.parse(String(mock.mock.calls.at(-1)![1]!.body))).toEqual({ link: 'https://www.youtube.com/@NewOne' });
});

test('a video of someone who is not followed offers to follow them', async () => {
  let asked = 0;
  const mock = serve({ 'POST /api/voices/videos': () => (asked++ === 0
    ? Response.json({ error: 'unknown_channel', name: 'New One' }, { status: 422 }) : Response.json({ name: 'New One', waiting: 1, page: more })) });
  render(<VoicesPanel />);
  await userEvent.click(await screen.findByRole('button', { name: 'Add a video' }));
  await userEvent.type(screen.getByRole('textbox'), 'https://youtu.be/0fmjqAjptKk{Enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent('The video is by New One');
  await userEvent.click(screen.getByRole('button', { name: 'Follow New One and add the video' }));
  expect(await screen.findByText(/The video was added to New One/)).toBeInTheDocument();
  expect(JSON.parse(String(mock.mock.calls.at(-1)![1]!.body))).toEqual({ link: 'https://youtu.be/0fmjqAjptKk', follow: true });
});

test('someone can be removed, and the removal undone', async () => {
  const mock = serve({
    'DELETE /api/voices/people?id=sample-a': () => Response.json({ ...page, people: page.people.slice(1) }),
    'POST /api/voices/people': () => Response.json({ name: 'Sample Channel A', waiting: 0, page }),
  });
  render(<VoicesPanel />);
  await userEvent.click(await screen.findByRole('heading', { name: 'Sample investor A' }));
  await userEvent.click(screen.getAllByRole('button', { name: 'Stop following' })[0]);
  expect(await screen.findByText('You no longer follow Sample Channel A.')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Sample investor A' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(await screen.findByRole('heading', { name: 'Sample investor A' })).toBeInTheDocument();
  expect(JSON.parse(String(mock.mock.calls.at(-1)![1]!.body))).toEqual({ link: page.people[0].url, sure: true });
});

test('a video that was added by hand shows its full date, and can be removed', async () => {
  const [first, ...others] = page.people;
  const old = { ...first.videos[0], id: 'old', url: 'https://www.youtube.com/watch?v=old', title: 'Old one', publishedAt: '2026-11-20T00:00:00Z', kept: true };
  const mock = serve({ 'POST /api/voices': () => Response.json({ ...page, people: [{ ...first, videos: [...first.videos, old] }, ...others] }) });
  render(<VoicesPanel />);
  expect(await screen.findByText(/Nov 20, 2026 · added by you/)).toBeInTheDocument();
  await userEvent.click(screen.getByText('Remove'));
  expect(mock.mock.calls.at(-1)).toMatchObject(['/api/voices/videos?id=old', { method: 'DELETE' }]);
});
