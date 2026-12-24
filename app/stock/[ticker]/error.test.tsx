import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StockError from './error';

const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

test('explains the failure and tries again on request', async () => {
  const reset = vi.fn();
  render(<StockError error={new Error('SEC unreachable')} reset={reset} />);
  expect(screen.getByRole('heading', { name: 'This page could not be loaded' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(reset).toHaveBeenCalledTimes(1);
});
