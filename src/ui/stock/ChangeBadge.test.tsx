import { render, screen } from '@testing-library/react';
import { ChangeBadge } from './ChangeBadge';

test.each([
  [0.183, 'pct', 'up', '▲', '+18.3%'],
  [-0.021, 'pp', 'down', '▼', '-2.1 pp'],
] as const)('a change of %s %s points %s', (change, changeUnit, direction, arrow, text) => {
  render(<ChangeBadge label="YoY" change={change} changeUnit={changeUnit} />);
  const badge = screen.getByTestId('change-YoY');
  expect(badge).toHaveAttribute('data-direction', direction);
  expect(badge).toHaveTextContent(arrow);
  expect(badge).toHaveTextContent(text);
});

test.each([[null, '—'], [0, '0.0%'], [0.0001, '0.0%']])('%s has no direction', (change, text) => {
  render(<ChangeBadge label="QoQ" change={change} changeUnit="pct" />);
  const badge = screen.getByTestId('change-QoQ');
  expect(badge).toHaveAttribute('data-direction', 'none');
  expect(badge).toHaveTextContent(text);
  expect(badge).not.toHaveTextContent(/[▲▼]/);
});
