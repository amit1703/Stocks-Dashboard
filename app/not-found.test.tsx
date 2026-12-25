import { render, screen } from '@testing-library/react';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import NotFound from './not-found';

test('an address that does not exist leads back to the watchlist', () => {
  render(<NotFound />);
  expect(screen.getByRole('heading', { level: 1, name: 'This page does not exist' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'To the watchlist' })).toHaveAttribute('href', '/');
});

test('in Hebrew too', () => {
  render(<LanguageProvider lang="he"><NotFound /></LanguageProvider>);
  expect(screen.getByRole('link', { name: 'לרשימת המעקב' })).toBeInTheDocument();
  expect(document.body.textContent).not.toMatch(/[A-Za-z]/);
});
