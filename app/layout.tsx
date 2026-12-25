import type { Metadata } from 'next';
import { dirOf } from '@/src/i18n/lang';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { SiteFooter } from '@/src/ui/shell/SiteFooter';
import { TopBar } from '@/src/ui/shell/TopBar';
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
          <TopBar />
          {children}
          <SiteFooter />
        </LanguageProvider>
      </body>
    </html>
  );
}
