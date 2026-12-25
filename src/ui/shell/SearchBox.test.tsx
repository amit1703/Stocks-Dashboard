import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchBox } from './SearchBox';

const push = vi.hoisted(() => vi.fn());
const path = vi.hoisted(() => ({ current: '/' }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => path.current }));

const RESULTS = [
  { ticker: 'NVDA', name: 'NVIDIA Corp' },
  { ticker: 'NVS', name: 'Novartis AG' },
];
const fetchMock = vi.fn();

beforeEach(() => {
  push.mockReset();
  path.current = '/';
  fetchMock.mockReset().mockImplementation(async (url: string, init?: RequestInit) =>
    (init?.method ? new Response(null, { status: 204 }) : Response.json(url === '/api/watchlist/tickers' ? ['NVDA'] : RESULTS)));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const searches = () => fetchMock.mock.calls.map(([url]) => url).filter((url) => url.startsWith('/api/search'));
const input = () => screen.getByPlaceholderText('Search ticker or company');

test('shows results and Enter opens the first one', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  expect(await screen.findByRole('option', { name: 'NVDA — NVIDIA Corp' })).toBeInTheDocument();
  expect(searches()).toEqual(['/api/search?q=nv']);
  await userEvent.keyboard('{Enter}');
  expect(push).toHaveBeenCalledExactlyOnceWith('/stock/NVDA');
  expect(input()).toHaveValue('');
});

test.each([['Ctrl', '{Control>}k{/Control}'], ['⌘', '{Meta>}k{/Meta}']])('%s K moves the cursor into the box from anywhere on the page', async (_name, keys) => {
  render(<><button>Elsewhere</button><SearchBox /></>);
  screen.getByRole('button', { name: 'Elsewhere' }).focus();
  await userEvent.keyboard('k');
  expect(input()).not.toHaveFocus();
  await userEvent.keyboard(keys);
  expect(input()).toHaveFocus();
});

test.each(['/technical', '/technical/NVDA'])('on %s a result opens its chart page', async (pathname) => {
  path.current = pathname;
  fetchMock.mockImplementation(async () => Response.json([{ ticker: 'AMD', name: 'Advanced Micro Devices' }]));
  render(<SearchBox />);
  await userEvent.type(input(), 'amd{Enter}');
  await waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith('/technical/AMD'));
});

test('one character makes no request', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'n');
  await new Promise((resolve) => setTimeout(resolve, 300));
  expect(fetchMock).not.toHaveBeenCalled();
});

test('Enter opens a one-letter ticker directly', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'f{Enter}');
  expect(push).toHaveBeenCalledExactlyOnceWith('/stock/F');
});

test('arrow keys move the selection', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  await screen.findAllByRole('option');
  await userEvent.keyboard('{ArrowDown}');
  expect(screen.getByRole('option', { name: /NVS/ })).toHaveAttribute('aria-selected', 'true');
  await userEvent.keyboard('{Enter}');
  expect(push).toHaveBeenCalledExactlyOnceWith('/stock/NVS');
});

test('clicking a result opens it', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  await userEvent.click(await screen.findByRole('option', { name: /NVS/ }));
  expect(push).toHaveBeenCalledExactlyOnceWith('/stock/NVS');
});

test('Enter pressed before the results arrive opens the first one when they do', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nvda{Enter}');
  await waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith('/stock/NVDA'));
});

test('Escape closes the list', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  await screen.findAllByRole('option');
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('option')).not.toBeInTheDocument();
});

test('says when nothing matches', async () => {
  fetchMock.mockImplementation(async () => Response.json([]));
  render(<SearchBox />);
  await userEvent.type(input(), 'qqq');
  expect(await screen.findByText('No company found')).toBeInTheDocument();
});

test('says when the search fails, instead of claiming no match', async () => {
  fetchMock.mockImplementation(async () => new Response(null, { status: 500 }));
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  expect(await screen.findByText('Search is not available right now')).toBeInTheDocument();
  expect(screen.queryByText('No company found')).not.toBeInTheDocument();
});

test('says which setting is missing', async () => {
  fetchMock.mockImplementation(async () => Response.json({ error: 'sec_contact_missing' }, { status: 503 }));
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  expect(await screen.findByText('Set SEC_CONTACT in .env.local, then restart the site')).toBeInTheDocument();
});

test('Enter after a failed search tries again', async () => {
  fetchMock.mockImplementationOnce(async () => new Response(null, { status: 500 }));
  render(<SearchBox />);
  await userEvent.type(input(), 'nvda');
  await screen.findByText('Search is not available right now');
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith('/stock/NVDA'));
});

test('leaving the box cancels an Enter that is still waiting for results', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nvda{Enter}');
  await userEvent.tab();
  await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(push).not.toHaveBeenCalled();
});

test('says that it is searching until the results arrive', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  expect(screen.getByRole('status')).toHaveTextContent('Searching…');
  await screen.findAllByRole('option');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('Enter on a list closed with Escape shows it again instead of opening a hidden choice', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  await screen.findAllByRole('option');
  await userEvent.keyboard('{Escape}{Enter}');
  expect(push).not.toHaveBeenCalled();
  expect(screen.getAllByRole('option')).toHaveLength(2);
});

test('fast typing makes one request, for the final text', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nvda');
  await screen.findAllByRole('option');
  expect(searches()).toEqual(['/api/search?q=nvda']);
});

test('a slow answer to an older query never replaces a newer one', async () => {
  let answerOld!: (response: Response) => void;
  fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => { answerOld = resolve; }));
  render(<SearchBox />);
  await userEvent.type(input(), 'am');
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  await userEvent.clear(input());
  await userEvent.type(input(), 'nv');
  await screen.findByRole('option', { name: /NVDA/ });
  answerOld(Response.json([{ ticker: 'AMD', name: 'Advanced Micro Devices' }]));
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['NVDA — NVIDIA Corp', 'NVS — Novartis AG']);
});

test('results in the watchlist are marked, and another can be added without leaving the search', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  expect(await screen.findByRole('button', { name: 'Remove NVDA from watchlist' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Add NVS to watchlist' }));
  expect(await screen.findByRole('button', { name: 'Remove NVS from watchlist' })).toBeInTheDocument();
  expect(screen.getAllByRole('option')).toHaveLength(2);
  expect(push).not.toHaveBeenCalled();
});

test('the buttons can be reached with the keyboard, and leaving them closes the list', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  await screen.findByRole('button', { name: 'Add NVS to watchlist' });
  await userEvent.tab();
  expect(screen.getByRole('link', { name: 'Fundamentals NVDA' })).toHaveFocus();
  await userEvent.tab();
  await userEvent.tab();
  expect(screen.getByRole('button', { name: 'Remove NVDA from watchlist' })).toHaveFocus();
  for (let i = 0; i < 4; i++) await userEvent.tab();
  expect(screen.queryByRole('option')).not.toBeInTheDocument();
});

test('each result also leads to each of its two screens, whatever screen the search is on', async () => {
  path.current = '/technical';
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  expect(await screen.findByRole('link', { name: 'Fundamentals NVS' })).toHaveAttribute('href', '/stock/NVS');
  const technical = screen.getByRole('link', { name: 'Technical NVS' });
  expect(technical).toHaveAttribute('href', '/technical/NVS');
  await userEvent.click(technical);
  expect(input()).toHaveValue('');
  expect(screen.queryByRole('option')).not.toBeInTheDocument();
});
