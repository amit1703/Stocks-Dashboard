import type { JSX } from 'react';

export interface GlossaryEntry { id: string; term: string; short: string; long: string; }

export function GlossaryList({ entries }: { entries: GlossaryEntry[] }): JSX.Element {
  if (entries.length === 0) return <p className="text-muted">The glossary is being written.</p>;
  return (
    <div className="grid gap-x-12 gap-y-6 md:grid-cols-2">
      {entries.map((entry) => (
        // The scroll margin keeps a linked entry clear of the sticky top bar.
        <section
          key={entry.id}
          id={entry.id}
          className="scroll-mt-32 border-t border-panel-border pt-3 target:border-text sm:scroll-mt-20"
        >
          <h2 className="text-lg font-semibold">{entry.term}</h2>
          <p className="mt-1 text-muted">{entry.long}</p>
        </section>
      ))}
    </div>
  );
}
