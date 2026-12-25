import { render, screen } from '@testing-library/react';
import { StockScreens } from './StockScreens';

test('leads to both screens of the stock and marks the open one', () => {
  render(<StockScreens ticker="NVDA" current="technical" />);
  expect(screen.getByRole('navigation', { name: 'Screens of NVDA' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Fundamentals' })).toHaveAttribute('href', '/stock/NVDA');
  expect(screen.getByRole('link', { name: 'Fundamentals' })).not.toHaveAttribute('aria-current');
  expect(screen.getByRole('link', { name: 'Technical' })).toHaveAttribute('href', '/technical/NVDA');
  expect(screen.getByRole('link', { name: 'Technical' })).toHaveAttribute('aria-current', 'page');
});
