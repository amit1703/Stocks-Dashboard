import { render, screen, within } from '@testing-library/react';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { BottomBar } from './BottomBar';

const path = vi.hoisted(() => ({ current: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => path.current }));
const links = (name = 'Screens') => within(screen.getByRole('navigation', { name })).getAllByRole('link');

test('the bar of a phone has the same six screens, and marks the one that is open', () => {
  path.current = '/technical/NVDA';
  render(<BottomBar />);
  expect(links().map((a) => [a.getAttribute('aria-label'), a.getAttribute('href')])).toEqual([
    ['Home', '/'], ['Watchlist', '/watchlist'], ['Fundamentals', '/stock'], ['Technical', '/technical'], ['News', '/news'], ['Investors', '/investors'], ['Buyers', '/buyers'],
  ]);
  expect(links().filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.textContent)).toEqual(['Technical']);
});

test('under an icon a long name is written short, and a screen reader still gets the whole name', () => {
  path.current = '/';
  render(<LanguageProvider lang="he"><BottomBar /></LanguageProvider>);
  expect(links('מסכים').map((a) => a.textContent)).toEqual(['בית', 'מעקב', 'פונדמנטלי', 'טכני', 'חדשות', 'משקיעים', 'קונים']);
  expect(screen.getByRole('link', { name: 'רשימת מעקב' })).toHaveTextContent('מעקב');
});
