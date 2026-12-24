import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchBox } from './SearchBox';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const RESULTS = [
  { ticker: 'NVDA', name: 'NVIDIA Corp' },
  { ticker: 'NVS', name: 'Novartis AG' },
];
const fetchMock = vi.fn();

beforeEach(() => {
  push.mockReset();
  fetchMock.mockReset().mockImplementation(async () => Response.json(RESULTS));
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const input = () => screen.getByPlaceholderText('Search ticker or company');

test('shows results and Enter opens the first one', async () => {
  render(<SearchBox />);
  await userEvent.type(input(), 'nv');
  expect(await screen.findByRole('option', { name: 'NVDA — NVIDIA Corp' })).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe('/api/search?q=nv');
  await userEvent.keyboard('{Enter}');
  expect(push).toHaveBeenCalledExactlyOnceWith('/stock/NVDA');
  expect(input()).toHaveValue('');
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
