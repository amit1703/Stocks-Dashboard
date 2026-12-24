import type { JSX } from 'react';

export interface GlossaryEntry { id: string; term: string; short: string; long: string; }

export function GlossaryList({ entries }: { entries: GlossaryEntry[] }): JSX.Element {
  if (entries.length === 0) return <p className="text-muted">The glossary is being written.</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {entries.map((entry) => (
        // The scroll margin keeps a linked entry clear of the sticky top bar.
        <section
          key={entry.id}
          id={entry.id}
          className="scroll-mt-32 rounded-xl border border-panel-border bg-panel p-4 target:border-accent sm:scroll-mt-20"
        >
          <h2 className="font-semibold">{entry.term}</h2>
          <p className="mt-1 text-muted">{entry.long}</p>
        </section>
      ))}
    </div>
  );
}
