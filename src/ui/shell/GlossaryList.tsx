'use client';

import type { JSX } from 'react';
import { partOf, type GlossaryItem, type GlossaryPart } from '@/src/explain/terms';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';

export function GlossaryList({ entries }: { entries: GlossaryItem[] }): JSX.Element | JSX.Element[] {
  const t = useMessages();
  const { nav } = t.technical.shell;
  if (entries.length === 0) return <p className="text-muted">{t.glossaryEmpty}</p>;
  const titles: [GlossaryPart, string][] = [['fundamentals', nav.fundamentals], ['technical', nav.technical], ['market', t.glossaryMarket]];
  const parts = titles.map(([part, title]) => ({ id: part, title, terms: entries.filter(({ id }) => partOf(id) === part) })).filter(({ terms }) => terms.length > 0);
  return parts.map(({ id: part, title, terms }) => (
    <section key={part} aria-labelledby={`part-${part}`} className="pt-4">
      <h2 id={`part-${part}`} className="text-2xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-5 grid gap-x-12 gap-y-6 md:grid-cols-2">
        {terms.map((entry) => (
          // The scroll margin keeps a linked entry clear of the sticky top bar.
          <section
            key={entry.id}
            id={entry.id}
            className="scroll-mt-20 border-t border-line pt-3 target:border-text md:scroll-mt-24"
          >
            <h3 className="text-lg font-semibold">{entry.term}</h3>
            <p className="mt-1 text-muted">{entry.long}</p>
            {entry.abbreviation && <p className="mt-1 text-sm text-muted">{t.inEnglish} <Ltr>{entry.abbreviation}</Ltr></p>}
          </section>
        ))}
      </div>
    </section>
  ));
}
