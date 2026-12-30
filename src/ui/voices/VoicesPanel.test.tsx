import { act, render, screen, waitFor, within } from '@testing-library/react';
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

test('shows the picture, and every opinion leads to its video and its stock', async () => {
  answers(page);
  render(<VoicesPanel />);
  const together = await screen.findByRole('region', { name: 'The general picture' });
  expect(within(together).getByText(/Spending on data centers/)).toBeInTheDocument();
  // The title counts nothing: the moods are in the table.
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Investors$/);
  expect(screen.queryByText(/2 bullish|1 mixed/)).toBeNull();
  const stocks = screen.getByRole('region', { name: 'Who thinks what' });
  expect(within(stocks).getByRole('link', { name: 'To the page of NVDA' })).toHaveAttribute('href', '/stock/NVDA');
  const credit = within(stocks).getAllByRole('link', { name: 'Watch Sample investor A: Sample video: chip stocks' })[0];
  expect(credit).toHaveAttribute('href', expect.stringContaining('&t=312s'));
  expect(credit).toHaveTextContent('Sample investor A, Dec 21');
  expect(screen.getByText(/Written by AI/)).toBeInTheDocument();
});

test('the table shows who thinks what, and a row opens to the reasons', async () => {
  const silent = { id: 'silent', name: { en: 'Silent One', he: 'שקט' }, channel: 'Silent', url: 'https://www.youtube.com/', following: true, videos: [] };
  answers({ ...page, people: [...page.people, silent] });
  render(<VoicesPanel />);
  const table = within(await screen.findByRole('table'));
  // Someone who said nothing has no column.
  expect(table.getAllByRole('columnheader')).toHaveLength(3);
  const cells = (name: RegExp) => within(table.getByRole('row', { name })).getAllByRole('cell').map((cell) => cell.textContent);
  expect(cells(/^The whole market/)).toEqual(['▲Bullish', '◆Mixed', '▲Bullish']);
  expect(cells(/^NVDA NVIDIA/)).toEqual(['▲BullishDec 21', '◆MixedDec 19', '–Did not say']);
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
const more: VoicesPage = { ...page, people: [...page.people, { id: 'UCnew', name: { en: 'New One', he: 'New One' }, channel: 'New One', url: 'https://www.youtube.com/channel/UCnew', following: false, videos: [] }] };

test('a pasted channel is added to the screen, its cost is told, and the field closes', async () => {
  const mock = serve({ 'POST /api/voices/people': () => Response.json({ name: 'New One', waiting: 2, videosAMonth: 10, page: more }) });
  render(<LanguageProvider lang="he"><VoicesPanel /></LanguageProvider>);
  await userEvent.click(await screen.findByRole('button', { name: 'הוספת יוטיובר' }));
  const field = screen.getByRole('textbox', { name: 'קישור לערוץ יוטיוב' });
  expect(field).toHaveFocus();
  await userEvent.type(field, 'https://www.youtube.com/@NewOne{Enter}');
  expect(await screen.findByText(/2 סרטונים מהימים האחרונים מסוכמים עכשיו.*בערך 10 סרטונים בחודש/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'New One' })).toBeInTheDocument();
  expect(field).not.toBeInTheDocument();
  expect(JSON.parse(String(mock.mock.calls.at(-1)![1]!.body))).toEqual({ link: 'https://www.youtube.com/@NewOne' });
});

test('a video of someone new tells that they are not followed', async () => {
  serve({ 'POST /api/voices/videos': () => Response.json({ name: 'New One', waiting: 1, isNew: true, page: more }) });
  render(<VoicesPanel />);
  await userEvent.click(await screen.findByRole('button', { name: 'Add a video' }));
  await userEvent.type(screen.getByRole('textbox'), 'https://youtu.be/0fmjqAjptKk{Enter}');
  expect(await screen.findByText(/New One is now in your list, without being followed/)).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.getByRole('switch', { name: 'Follow New One' })).not.toBeChecked();
});

test('the switch of each person turns the following off and on, and asks about a costly channel', async () => {
  const off = { ...page, people: page.people.map((person, i) => (i === 0 ? { ...person, following: false } : person)) };
  const replies = [
    Response.json({ name: 'Sample Channel A', waiting: 0, page: off }),
    Response.json({ error: 'many_videos', name: 'Sample Channel A', videosAMonth: 90 }, { status: 422 }),
    Response.json({ name: 'Sample Channel A', waiting: 3, videosAMonth: 90, page }),
  ];
  const mock = serve({ 'PATCH /api/voices/people': () => replies.shift()! });
  const sent = () => JSON.parse(String(mock.mock.calls.at(-1)![1]!.body));
  render(<VoicesPanel />);
  const toggle = await screen.findByRole('switch', { name: 'Follow Sample investor A' });
  expect(toggle).toBeChecked();
  await userEvent.click(toggle);
  expect(sent()).toEqual({ id: 'sample-a', following: false });
  expect(toggle).not.toBeChecked();
  expect(screen.getByRole('heading', { name: 'Sample investor A' })).toBeInTheDocument();
  await userEvent.click(toggle);
  expect(await screen.findByText(/about 90 videos a month/)).toBeInTheDocument();
  expect(toggle).not.toBeChecked();
  await userEvent.click(screen.getByRole('button', { name: 'Follow anyway' }));
  expect(sent()).toEqual({ id: 'sample-a', following: true, sure: true });
  expect(await screen.findByText(/3 recent videos are being summarized/)).toBeInTheDocument();
  expect(toggle).toBeChecked();
});

test('someone can be removed, and the removal undone', async () => {
  const mock = serve({
    'DELETE /api/voices/people?id=sample-a': () => Response.json({ ...page, people: page.people.slice(1) }),
    'PATCH /api/voices/people': () => Response.json(page),
  });
  render(<VoicesPanel />);
  await userEvent.click(await screen.findByRole('heading', { name: 'Sample investor A' }));
  await userEvent.click(screen.getAllByRole('button', { name: 'Remove investor' })[0]);
  expect(await screen.findByText('Sample Channel A was removed from the list.')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Sample investor A' })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(await screen.findByRole('heading', { name: 'Sample investor A' })).toBeInTheDocument();
  expect(JSON.parse(String(mock.mock.calls.at(-1)![1]!.body))).toEqual({ id: 'sample-a', removed: false });
});

test('a video that was added by hand shows its full date', async () => {
  const [first, ...others] = page.people;
  const old = { ...first.videos[0], id: 'old', url: 'https://www.youtube.com/watch?v=old', title: 'Old one', publishedAt: '2026-11-20T00:00:00Z', kept: true };
  serve({ 'POST /api/voices': () => Response.json({ ...page, people: [{ ...first, videos: [...first.videos, old] }, ...others] }) });
  render(<VoicesPanel />);
  expect(await screen.findByText(/Nov 20, 2026 · added by you/)).toBeInTheDocument();
});

test('any video can be removed, and the removal undone', async () => {
  const [first, ...others] = page.people;
  const [video, ...rest] = first.videos;
  const mock = serve({
    [`DELETE /api/voices/videos?id=${video.id}`]: () => Response.json({ ...page, latest: page.latest.filter(({ id }) => id !== video.id), people: [{ ...first, videos: rest }, ...others] }),
    'PATCH /api/voices/videos': () => Response.json(page),
  });
  render(<VoicesPanel />);
  await userEvent.click(await screen.findByRole('heading', { name: 'Sample investor A' }));
  await userEvent.click(screen.getAllByText(/^\d+ videos?$/)[0]);
  await userEvent.click(screen.getByRole('button', { name: `Remove video: ${video.title}` }));
  expect(await screen.findByText(/was removed and no longer counts/)).toHaveTextContent(video.title);
  expect(screen.queryByRole('link', { name: video.title })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(await screen.findAllByRole('link', { name: video.title })).toHaveLength(2); // in the latest videos and under the person
  expect(screen.queryByText(/was removed and no longer counts/)).not.toBeInTheDocument();
  expect(JSON.parse(String(mock.mock.calls.at(-1)![1]!.body))).toEqual({ id: video.id, removed: false });
});

test('the field for a link stays open when there is a problem, with the link in it', async () => {
  serve({ 'POST /api/voices/videos': () => Response.json({ error: 'not_found' }, { status: 422 }) });
  render(<VoicesPanel />);
  await userEvent.click(await screen.findByRole('button', { name: 'Add a video' }));
  await userEvent.type(screen.getByRole('textbox'), 'https://youtu.be/0fmjqAjptKk{Enter}');
  expect(await screen.findByRole('alert')).toHaveTextContent('YouTube has no such page');
  expect(screen.getByRole('textbox')).toHaveValue('https://youtu.be/0fmjqAjptKk');
});

test('the confirmation goes when the summary is done', async () => {
  let stored = page;
  serve({
    'GET /api/voices': () => Response.json(stored),
    'POST /api/voices/videos': () => { stored = { ...page, working: true, waiting: 1 }; return Response.json({ name: 'Sample Channel A', waiting: 1, page: stored }); },
  });
  render(<VoicesPanel />);
  await userEvent.click(await screen.findByRole('button', { name: 'Add a video' }));
  await userEvent.type(screen.getByRole('textbox'), 'https://youtu.be/0fmjqAjptKk{Enter}');
  expect(await screen.findByText(/The video was added to Sample Channel A and is being summarized/)).toBeInTheDocument();
  stored = page;
  await waitFor(() => expect(screen.queryByText(/The video was added/)).not.toBeInTheDocument(), { timeout: 6000 });
}, 10_000);

test('the latest videos of everyone are listed with their summaries, and opening or marking one makes it seen', async () => {
  const seen = (id: string) => ({ ...page, latest: page.latest.map((video) => (video.id === id ? { ...video, seen: true } : video)) });
  const mock = serve({ 'PATCH /api/voices/videos': () => Response.json(seen('sample00001')) });
  render(<VoicesPanel />);
  const latest = within(await screen.findByRole('region', { name: 'Latest videos' }));
  expect(latest.getAllByRole('heading', { level: 3 }).map((title) => title.textContent)).toEqual(page.latest.map(({ title }) => title));
  expect(latest.getByText(/^A plan for 2027/)).toBeInTheDocument();
  expect(latest.getByText('Waiting for its summary.')).toBeInTheDocument();
  expect(latest.getByText(/^4 videos you have not seen/)).toBeInTheDocument();
  await userEvent.click(latest.getByRole('link', { name: 'Sample video: my plan for next year' }));
  expect(JSON.parse(String(mock.mock.calls.at(-1)![1]!.body))).toEqual({ id: 'sample00001', seen: true });
  expect(await latest.findByText(/^3 videos you have not seen/)).toBeInTheDocument();
  await userEvent.click(latest.getByRole('button', { name: 'Seen: Sample video: my plan for next year' }));
  expect(JSON.parse(String(mock.mock.calls.at(-1)![1]!.body))).toEqual({ id: 'sample00001', seen: false });
});

test('seven videos are shown first, and a button shows the others', async () => {
  const many = Array.from({ length: 9 }, (_, i) => ({ ...page.latest[0], id: `v${i}`, title: `Video ${i}` }));
  answers({ ...page, latest: many });
  render(<VoicesPanel />);
  const latest = within(await screen.findByRole('region', { name: 'Latest videos' }));
  expect(latest.getAllByRole('heading', { level: 3 })).toHaveLength(7);
  await userEvent.click(latest.getByRole('button', { name: 'Show 2 more videos' }));
  expect(latest.getAllByRole('heading', { level: 3 })).toHaveLength(9);
});
