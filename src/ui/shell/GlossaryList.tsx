'use client';

import type { JSX } from 'react';
import type { GlossaryItem } from '@/src/explain/terms';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';

export function GlossaryList({ entries }: { entries: GlossaryItem[] }): JSX.Element {
  const t = useMessages();
  if (entries.length === 0) return <p className="text-muted">{t.glossaryEmpty}</p>;
  return (
    <div className="grid gap-x-12 gap-y-6 md:grid-cols-2">
      {entries.map((entry) => (
        // The scroll margin keeps a linked entry clear of the sticky top bar.
        <section
          key={entry.id}
          id={entry.id}
          className="scroll-mt-32 border-t border-panel-border pt-3 target:border-text sm:scroll-mt-20"
        >
          <h2 className="text-lg font-semibold">
            {entry.term}
            {entry.english && <>{' '}<span className="font-normal text-muted"><Ltr>{entry.english}</Ltr></span></>}
          </h2>
          <p className="mt-1 text-muted">{entry.long}</p>
        </section>
      ))}
    </div>
  );
}
