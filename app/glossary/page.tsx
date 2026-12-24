import type { Metadata } from 'next';
import { getGlossary } from '@/src/explain/terms';
import { MESSAGES } from '@/src/i18n/messages';
import { getLang } from '@/src/i18n/server';
import { GlossaryList } from '@/src/ui/shell/GlossaryList';

export async function generateMetadata(): Promise<Metadata> {
  return { title: MESSAGES[await getLang()].glossary };
}

export default async function GlossaryPage() {
  const lang = await getLang();
  return (
    <main className="mx-auto max-w-[1760px] space-y-6 px-5 py-8 sm:px-8 xl:px-12">
      <h1 className="text-4xl font-semibold tracking-tight">{MESSAGES[lang].glossary}</h1>
      <GlossaryList entries={getGlossary(lang)} />
    </main>
  );
}
