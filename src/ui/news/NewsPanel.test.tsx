import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import sample from '@/fixtures/news.json';
import { NewsPanel } from './NewsPanel';

const respond = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body }) as Response;
const fetchMock = vi.fn(async (): Promise<Response> => respond(sample));
beforeEach(() => { fetchMock.mockReset().mockImplementation(async () => respond(sample)); vi.stubGlobal('fetch', fetchMock); });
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
  expect(fetchMock).toHaveBeenLastCalledWith('/api/news', expect.objectContaining({ method: 'POST', body: '{"force":true}' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('could not be updated');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
  expect(screen.getByText(/FOMC statement/)).toBeInTheDocument();
});
