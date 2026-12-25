import { render } from '@testing-library/react';
import { MiniChart } from './MiniChart';

test('the dashed line and the marks on it are blue, and orange is left to the name of what stands out', () => {
  const { container } = render(<MiniChart closes={[1, 3, 2]} guide={[2, 2, 2]} touches={[{ i: 2, price: 2 }]} label="Small chart" />);
  const [guide, price, touch] = [...container.querySelectorAll('polyline, path')];
  expect(guide).toHaveAttribute('stroke-dasharray');
  expect(guide).toHaveAttribute('stroke', 'var(--guide, #338ced)');
  expect(touch).toHaveAttribute('stroke', 'var(--guide, #338ced)');
  expect(price).toHaveAttribute('stroke', 'var(--soft)');
});
