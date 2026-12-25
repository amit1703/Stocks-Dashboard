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

test('the bar has four screens, in this order', () => {
  expect(Object.entries(links('/').hrefs)).toEqual([
    ['Watchlist', '/'], ['Fundamentals', '/stock'], ['Technical', '/technical'], ['Glossary', '/glossary'],
  ]);
});

test.each([
  ['/', 'Watchlist'], ['/stock', 'Fundamentals'], ['/stock/NVDA', 'Fundamentals'], ['/stock/NVDA/revenue', 'Fundamentals'],
  ['/technical', 'Technical'], ['/technical/NVDA', 'Technical'], ['/technical/learn/cci20', 'Technical'], ['/glossary', 'Glossary'],
])('on %s only %s is marked', (pathname, name) => {
  expect(links(pathname).current).toEqual([name]);
});

test('the news is not a screen of the menu, so nothing is marked there', () => {
  expect(links('/news').current).toEqual([]);
});

test.each(['/stock/NVDA', '/stock/NVDA/revenue'])('from %s, Technical opens the same stock and Fundamentals leads back to the strong companies', (pathname) => {
  expect(links(pathname).hrefs).toMatchObject({ Fundamentals: '/stock', Technical: '/technical/NVDA' });
});

test('from the chart of a stock, Technical leads back to the interesting charts', () => {
  expect(links('/technical/nvda').hrefs).toMatchObject({ Fundamentals: '/stock/NVDA', Technical: '/technical' });
});

test('a ticker with a special character is encoded once', () => {
  expect(links('/stock/BF%2FB').hrefs.Technical).toBe('/technical/BF%2FB');
});

test('an explanation page is not taken for a stock', () => {
  expect(links('/technical/learn/cci20').hrefs).toMatchObject({ Fundamentals: '/stock', Technical: '/technical' });
});

test('the bar is in Hebrew', () => {
  path.current = '/technical';
  render(<LanguageProvider lang="he"><NavLinks /></LanguageProvider>);
  expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['רשימת מעקב', 'פונדמנטלי', 'טכני', 'מילון']);
});
