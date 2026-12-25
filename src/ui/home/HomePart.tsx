import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { Icon, type IconName } from './icons';

const TINTS = {
  blue: 'bg-blue/15 text-blue', amber: 'bg-amber/15 text-amber', violet: 'bg-violet/15 text-violet',
  teal: 'bg-teal/15 text-teal', rose: 'bg-rose/15 text-rose',
};

/** One part of the home page: a title in its own colour, a link to the screen that has everything, and a few lines. */
export function HomePart({ id, tint, title, more, className = '', children }: {
  id: IconName; tint: keyof typeof TINTS; title: string; more: { name: string; href: string }; className?: string; children: ReactNode;
}): JSX.Element {
  const [surface, colour] = TINTS[tint].split(' ');
  return (
    <section aria-labelledby={`home-${id}`} className={className}>
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <div className={`flex items-center gap-x-3 ${colour}`}>
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${surface}`}><Icon name={id} className="size-5" /></span>
          <h2 id={`home-${id}`} className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
        </div>
        <Link href={more.href} className="py-2 text-sm text-muted underline underline-offset-4 hover:text-text">{more.name}</Link>
      </div>
      {children}
    </section>
  );
}
