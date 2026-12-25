import { render, screen } from '@testing-library/react';
import { SiteFooter } from './SiteFooter';

test('the foot of every page leads to the glossary', () => {
  render(<SiteFooter />);
  expect(screen.getByRole('link', { name: 'Glossary' })).toHaveAttribute('href', '/glossary');
});
