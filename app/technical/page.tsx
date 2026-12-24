import type { Metadata } from 'next';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { TechnicalList } from '@/src/ui/technical/TechnicalList';

export async function generateMetadata(): Promise<Metadata> {
  return { title: MESSAGES[await getLang()].technical.shell.nav.technical };
}

export default async function TechnicalPage() {
  const { nav, list } = MESSAGES[await getLang()].technical.shell;
  return (
    <main className="mx-auto max-w-[1760px] px-5 py-8 sm:px-8 sm:py-12 xl:px-12">
      <h1 className="text-5xl font-semibold tracking-tight sm:text-6xl">{nav.technical}</h1>
      <p className="mt-3 max-w-[60ch] text-muted">{list.intro}</p>
      {/* The API answers sample rows in every DATA_MODE until Task 15 of the Technical screen plan.
          From then on, show this only when isFixtureMode() is true. */}
      <p className="mt-6 rounded-2xl border border-warn/40 bg-warn/10 px-5 py-3 text-sm text-warn">{list.sampleNotice}</p>
      <div className="mt-6"><TechnicalList /></div>
    </main>
  );
}
