import { render, screen } from '@testing-library/react';
import { Sparkline, toneOf } from './Sparkline';

const lastPoint = () => screen.getByRole('img', { name: 'Price' }).querySelector('path')!;

test.each([
  ['up', 'var(--pos)'], ['down', 'var(--neg)'], [null, 'var(--soft)'],
] as const)('the line is grey, and only its last point says which way the figure went: %s', (tone, colour) => {
  render(<Sparkline values={[3, null, 5, 4]} label="Price" tone={tone} />);
  expect(screen.getByRole('img', { name: 'Price' }).querySelector('polyline')).toHaveAttribute('stroke', 'var(--soft)');
  expect(lastPoint()).toHaveAttribute('stroke', colour);
  // The last known value, which here is neither the highest nor the lowest: halfway up, at the right edge.
  expect(lastPoint()).toHaveAttribute('d', 'M95.0 20.0h0');
});

test('one known value is not a line', () => {
  const { container } = render(<Sparkline values={[null, 5]} label="Price" />);
  expect(container).toBeEmptyDOMElement();
});

test('a change that is zero or unknown has no direction', () => {
  expect([0.01, -0.01, 0, null, undefined].map(toneOf)).toEqual(['up', 'down', null, null, null]);
});
