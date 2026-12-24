import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LanguageButton } from './LanguageButton';
import { LanguageProvider, useLang } from './LanguageProvider';

const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));

const Show = () => <p>{useLang()}</p>;
afterEach(() => { document.cookie = 'lang=; max-age=0; path=/'; });

test('the language is English unless a provider says otherwise', () => {
  const { rerender } = render(<Show />);
  expect(screen.getByText('en')).toBeInTheDocument();
  rerender(<LanguageProvider lang="he"><Show /></LanguageProvider>);
  expect(screen.getByText('he')).toBeInTheDocument();
});

test.each([['en', 'עברית', 'he'], ['he', 'English', 'en']] as const)(
  'from %s the button offers %s, remembers it and reloads the page data', async (lang, name, next) => {
    refresh.mockClear();
    render(<LanguageProvider lang={lang}><LanguageButton /></LanguageProvider>);
    const button = screen.getByRole('button', { name });
    expect(button).toHaveAttribute('lang', next);
    await userEvent.click(button);
    expect(document.cookie).toBe(`lang=${next}`);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
