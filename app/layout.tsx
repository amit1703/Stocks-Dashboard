import type { Metadata } from 'next';
import Link from 'next/link';
import { dirOf } from '@/src/i18n/lang';
import { LanguageButton } from '@/src/i18n/LanguageButton';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { SearchBox } from '@/src/ui/shell/SearchBox';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { appName, appDescription } = MESSAGES[await getLang()];
  return { title: { default: appName, template: `%s · ${appName}` }, description: appDescription };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const lang = await getLang();
  const t = MESSAGES[lang];
  return (
    <html lang={lang} dir={dirOf(lang)} className="dark">
      <body>
        <LanguageProvider lang={lang}>
          <div className="sticky top-0 z-40 border-b border-panel-border bg-bg">
            <nav className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-8">
              <Link href="/" className="font-serif text-xl font-semibold">{t.appName}</Link>
              {/* On a phone the search box takes its own row under the links. */}
              <div className="order-last w-full sm:order-none sm:w-auto sm:max-w-md sm:flex-1">
                <SearchBox />
              </div>
              <div className="flex items-center gap-5">
                <Link href="/glossary" className="text-muted hover:text-text">{t.glossary}</Link>
                <LanguageButton className="cursor-pointer rounded-sm border border-panel-border px-3 py-1 text-sm hover:border-text" />
              </div>
            </nav>
          </div>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
