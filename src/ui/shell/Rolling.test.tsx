import { act, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Rolling } from './Rolling';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** A reader who did not ask for less motion. */
const allowMotion = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('no-preference') }));

test('the first figure stands still, and for a reader who asked for less motion a new figure simply replaces it', () => {
  const { container, rerender } = render(<Rolling text="$115.8B" />);
  expect(container).toHaveTextContent('$115.8B');
  rerender(<Rolling text="$391.0B" />);
  expect(container).toHaveTextContent('$391.0B');
});

test('a new figure rolls from the old one to itself, written like it', () => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  allowMotion();
  const { container, rerender } = render(<Rolling text="$115.8B" />);
  rerender(<Rolling text="$391.0B" />);
  expect(container).toHaveTextContent('$115.8B');
  act(() => { vi.advanceTimersByTime(200); });
  const onTheWay = Number(/^\$(\d+\.\d)B$/.exec(container.textContent!)![1]);
  expect(onTheWay).toBeGreaterThan(115.8);
  expect(onTheWay).toBeLessThan(391);
  act(() => { vi.advanceTimersByTime(400); });
  expect(container).toHaveTextContent('$391.0B');
});

test('figures that are not written alike do not roll, and neither does a figure that is missing', () => {
  allowMotion();
  const { container, rerender } = render(<Rolling text="$900.0M" />);
  rerender(<Rolling text="$1.2B" />);
  expect(container).toHaveTextContent('$1.2B');
  rerender(<Rolling text="—" />);
  expect(container).toHaveTextContent('—');
  rerender(<Rolling text="74.8%" />);
  expect(container).toHaveTextContent('74.8%');
});
