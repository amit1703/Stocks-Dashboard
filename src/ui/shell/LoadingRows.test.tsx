import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { LoadingRows } from './LoadingRows';

test('the grey rows are as many as asked for, and a screen reader does not meet them', () => {
  const { container } = render(<LoadingRows rows={4} className="mt-6" />);
  const rows = container.firstElementChild!;
  expect(rows).toHaveAttribute('aria-hidden', 'true');
  expect(rows).toHaveClass('mt-6');
  expect(rows.children).toHaveLength(4);
  expect(rows.querySelectorAll('.skeleton')).toHaveLength(12);
});
