import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

/** One part of the home page: a title, a link to the screen that has everything, and a few lines. */
export function HomePart({ id, title, more, className = '', children }: {
  id: string; title: string; more: { name: string; href: string }; className?: string; children: ReactNode;
}): JSX.Element {
  return (
    <section aria-labelledby={`home-${id}`} className={className}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 id={`home-${id}`} className="text-2xl font-semibold tracking-tight">{title}</h2>
        <Link href={more.href} className="py-2 text-sm text-muted underline underline-offset-4 hover:text-text">{more.name}</Link>
      </div>
      {children}
    </section>
  );
}
