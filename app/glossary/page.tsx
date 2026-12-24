import type { Metadata } from 'next';
import glossary from '@/content/glossary.json';
import { GlossaryList, type GlossaryEntry } from '@/src/ui/shell/GlossaryList';

export const metadata: Metadata = { title: 'Glossary' };

export default function GlossaryPage() {
  return (
    <main className="mx-auto max-w-[1280px] space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Glossary</h1>
      <GlossaryList entries={glossary as GlossaryEntry[]} />
    </main>
  );
}
