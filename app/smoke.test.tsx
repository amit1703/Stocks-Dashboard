import { render, screen } from '@testing-library/react';
import Home from './page';

test('home page shows the app name as its heading', () => {
  render(<Home />);
  expect(screen.getByRole('heading', { name: 'Fundamentals' })).toBeInTheDocument();
});
