import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { loadOverlayContent } from '@/src/explain/technicalContent';
import { OverlayHelp } from './OverlayHelp';

const route = vi.hoisted(() => ({ params: {} as { ticker?: string }, query: '' }));
vi.mock('next/navigation', () => ({ useParams: () => route.params, useSearchParams: () => new URLSearchParams(route.query) }));
beforeEach(() => { route.params = {}; route.query = ''; });

const what = loadOverlayContent('cci20').what;
const button = () => screen.getByRole('button', { name: 'What is this: CCI' });

test('a click shows the explanation, with a link to the full one', async () => {
  render(<OverlayHelp id="cci20" />);
  expect(screen.queryByText(what)).not.toBeInTheDocument();
  await userEvent.click(button());
  expect(screen.getByText(what)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Learn more' })).toHaveAttribute('href', '/technical/learn/cci20');
});

test('the link remembers the stock and the timeframe it was opened from', async () => {
  route.params = { ticker: 'nvda' };
  route.query = 'tf=4h';
  render(<OverlayHelp id="cci20" />);
  await userEvent.click(button());
  expect(screen.getByRole('link', { name: 'Learn more' })).toHaveAttribute('href', '/technical/learn/cci20?ticker=NVDA&tf=4h');
});

test('a second click, Escape, a tap elsewhere and scrolling close it', async () => {
  render(<><OverlayHelp id="cci20" /><p>outside</p></>);
  const closings = [
    () => userEvent.click(button()),
    () => userEvent.keyboard('{Escape}'),
    async () => { fireEvent.pointerDown(screen.getByText('outside')); },
    async () => { fireEvent.scroll(document); },
  ];
  for (const close of closings) {
    await userEvent.click(button());
    expect(screen.getByText(what)).toBeInTheDocument();
    await close();
    expect(screen.queryByText(what)).not.toBeInTheDocument();
  }
});
