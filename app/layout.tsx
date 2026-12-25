import type { Metadata } from 'next';
import { dirOf } from '@/src/i18n/lang';
import { LanguageProvider } from '@/src/i18n/LanguageProvider';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { startedAt } from '@/src/server/startedAt';
import { AiCostLink } from '@/src/ui/ai/AiCostLink';
import { FreshTab } from '@/src/ui/shell/FreshTab';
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
      {/* On a phone the page ends above the bar of the screens. */}
      <body className="pb-8 max-md:pb-28">
        <LanguageProvider lang={lang}>
          {/* Only `next dev` keeps an open tab across a new version. A built site loads the page again by itself. */}
          {process.env.NODE_ENV === 'development' && <FreshTab started={startedAt()} />}
          <TopBar />
          {children}
          <AiCostLink />
        </LanguageProvider>
      </body>
    </html>
  );
}
