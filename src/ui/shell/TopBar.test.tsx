import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { TopBar } from './TopBar';

const path = vi.hoisted(() => ({ current: '/' }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => path.current }));

beforeEach(() => {
  path.current = '/';
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([])));
});
afterEach(() => vi.unstubAllGlobals());

const opener = () => screen.getByRole('button', { name: 'Search' });
const box = () => screen.getByRole('combobox', { name: 'Search ticker or company' });

test('the mark leads home, and the screens are in the row and in the bar of a phone', () => {
  render(<TopBar />);
  expect(screen.getByRole('link', { name: 'Stocks dashboard' })).toHaveAttribute('href', '/');
  expect(screen.getAllByRole('navigation', { name: 'Screens' })).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'עברית' })).toBeInTheDocument();
});

test('the glossary stands right before the language, and is marked when it is open', () => {
  const { rerender } = render(<TopBar />);
  const link = () => screen.getByRole('link', { name: 'Glossary' });
  expect(link()).toHaveAttribute('href', '/glossary');
  expect(link()).not.toHaveAttribute('aria-current');
  expect(link().nextElementSibling).toBe(screen.getByRole('button', { name: 'עברית' }));
  path.current = '/glossary';
  rerender(<TopBar />);
  expect(link()).toHaveAttribute('aria-current', 'page');
});

test('in Hebrew the glossary has a short name', () => {
  render(<LanguageProvider lang="he"><TopBar /></LanguageProvider>);
  expect(screen.getByRole('link', { name: 'מילון' })).toHaveAttribute('href', '/glossary');
});

test('on a narrow screen a button opens the search box and the cursor moves into it, and a second press folds it', async () => {
  render(<TopBar />);
  expect(opener()).toHaveAttribute('aria-expanded', 'false');
  expect(box().closest('search')).toHaveClass('max-lg:hidden');
  await userEvent.click(opener());
  expect(opener()).toHaveAttribute('aria-expanded', 'true');
  expect(box().closest('search')).not.toHaveClass('max-lg:hidden');
  expect(box()).toHaveFocus();
  await userEvent.click(opener());
  expect(opener()).toHaveAttribute('aria-expanded', 'false');
});

test('the search box folds again on another page', async () => {
  const { rerender } = render(<TopBar />);
  await userEvent.click(opener());
  path.current = '/stock/NVDA';
  rerender(<TopBar />);
  expect(opener()).toHaveAttribute('aria-expanded', 'false');
});
