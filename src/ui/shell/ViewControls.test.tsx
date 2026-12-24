import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ViewControls } from './ViewControls';

function setup(quarterlyAvailable = true) {
  const onViewChange = vi.fn();
  const onRangeChange = vi.fn();
  render(<ViewControls view="quarterly" range={20} quarterlyAvailable={quarterlyAvailable}
    onViewChange={onViewChange} onRangeChange={onRangeChange} />);
  return { onViewChange, onRangeChange };
}

test('reports a change of view and of range', async () => {
  const { onViewChange, onRangeChange } = setup();
  await userEvent.click(screen.getByRole('button', { name: 'Annual' }));
  expect(onViewChange).toHaveBeenCalledExactlyOnceWith('annual');
  await userEvent.click(screen.getByRole('button', { name: '1Y' }));
  expect(onRangeChange).toHaveBeenCalledExactlyOnceWith(4);
});

test('marks the active choices as pressed', () => {
  setup();
  const pressed = screen.getAllByRole('button', { pressed: true }).map((b) => b.textContent);
  expect(pressed).toEqual(['Quarterly', '5Y']);
});

test('Quarterly is disabled when the company has no quarters', () => {
  setup(false);
  expect(screen.getByRole('button', { name: 'Quarterly' })).toBeDisabled();
});
