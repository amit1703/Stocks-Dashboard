import { render, screen, within } from '@testing-library/react';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { NavLinks } from './NavLinks';

const path = vi.hoisted(() => ({ current: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => path.current }));

function links(pathname: string) {
  path.current = pathname;
  const { unmount } = render(<NavLinks />);
  const all = within(screen.getByRole('navigation', { name: 'Screens' })).getAllByRole('link');
  const result = {
    hrefs: Object.fromEntries(all.map((a) => [a.textContent, a.getAttribute('href')])),
    current: all.filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.textContent),
  };
  unmount();
  return result;
}

test('the bar has six screens, in this order', () => {
  expect(Object.entries(links('/').hrefs)).toEqual([
    ['Home', '/'], ['Watchlist', '/watchlist'], ['Fundamentals', '/stock'], ['Technical', '/technical'], ['News', '/news'], ['Investors', '/investors'],
  ]);
});

test.each([
  ['/', 'Home'], ['/watchlist', 'Watchlist'], ['/stock', 'Fundamentals'], ['/stock/NVDA', 'Fundamentals'], ['/stock/NVDA/revenue', 'Fundamentals'],
  ['/technical', 'Technical'], ['/technical/NVDA', 'Technical'], ['/technical/learn/cci20', 'Technical'], ['/news', 'News'], ['/investors', 'Investors'],
])('on %s only %s is marked', (pathname, name) => {
  expect(links(pathname).current).toEqual([name]);
});

test('on the glossary, which is not in the bar, nothing is marked', () => {
  expect(links('/glossary').current).toEqual([]);
});

test.each(['/stock/NVDA', '/stock/NVDA/revenue', '/technical/NVDA', '/technical/learn/cci20'])('from %s, Fundamentals and Technical open their lists', (pathname) => {
  expect(links(pathname).hrefs).toMatchObject({ Fundamentals: '/stock', Technical: '/technical' });
});

test('the bar is in Hebrew', () => {
  path.current = '/technical';
  render(<LanguageProvider lang="he"><NavLinks /></LanguageProvider>);
  expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['בית', 'רשימת מעקב', 'פונדמנטלי', 'טכני', 'חדשות', 'משקיעים']);
});
