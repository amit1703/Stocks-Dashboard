import type { Metadata } from 'next';
import glossary from '@/content/glossary.json';
import { GlossaryList, type GlossaryEntry } from '@/src/ui/shell/GlossaryList';

export const metadata: Metadata = { title: 'Glossary' };

export default function GlossaryPage() {
  return (
    <main className="mx-auto max-w-[1360px] space-y-6 px-4 py-8 sm:px-8">
      <h1 className="font-serif text-4xl font-medium">Glossary</h1>
      <GlossaryList entries={glossary as GlossaryEntry[]} />
    </main>
  );
}
