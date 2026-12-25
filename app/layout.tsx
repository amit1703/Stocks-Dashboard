import type { Metadata } from 'next';
import { dirOf } from '@/src/i18n/lang';
import { LanguageButton } from '@/src/i18n/LanguageButton';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { NavLinks } from '@/src/ui/shell/NavLinks';
import { SearchBox } from '@/src/ui/shell/SearchBox';
import { SiteFooter } from '@/src/ui/shell/SiteFooter';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { appName, appDescription } = MESSAGES[await getLang()];
  return { title: { default: appName, template: `%s · ${appName}` }, description: appDescription };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const lang = await getLang();
  return (
    <html lang={lang} dir={dirOf(lang)} className="dark">
      <body>
        <LanguageProvider lang={lang}>
          <div className="sticky top-0 z-40 bg-bg/90 backdrop-blur">
            {/* On a phone the screens take the first row, and the search box and the language the second. */}
            <div className="mx-auto flex max-w-[1760px] flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 md:gap-x-8 sm:px-8 xl:px-12">
              <NavLinks className="flex w-full justify-between gap-x-1 text-sm min-[400px]:text-[15px] md:w-auto md:justify-start md:gap-x-7 md:text-base" />
              <search className="min-w-0 flex-1 md:max-w-md"><SearchBox /></search>
              <LanguageButton className="shrink-0 cursor-pointer rounded-full bg-panel px-4 py-1.5 text-sm hover:bg-panel-border md:ms-auto" />
            </div>
          </div>
          {children}
          <SiteFooter />
        </LanguageProvider>
      </body>
    </html>
  );
}
