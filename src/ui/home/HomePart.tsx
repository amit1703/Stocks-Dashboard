import Link from 'next/link';
import type { JSX, ReactNode } from 'react';
import { Icon } from '@/src/ui/shell/icons';
import { LoadingRows } from '@/src/ui/shell/LoadingRows';
import { LABEL } from '@/src/ui/shell/type';

/** A row of a part: a thin line above it. In a TrailList, the soft surface under the pointer covers it. */
export const ROW = '-mx-3 flex gap-x-4 rounded-xl px-3 py-3.5';

/** One part of the home page: a small title, a link to the screen that has everything, and a few lines. */
export function HomePart({ id, title, more, className = '', children }: {
  id: string; title: string; more: { name: string; href: string }; className?: string; children: ReactNode;
}): JSX.Element {
  return (
    <section aria-labelledby={`home-${id}`} className={`min-w-0 ${className}`}>
      <div className="flex items-baseline justify-between gap-x-3 pb-3">
        <h2 id={`home-${id}`} className={LABEL}>{title}</h2>
        <Link href={more.href} className="inline-flex shrink-0 items-center gap-x-1.5 text-sm text-muted hover:text-text">
          {more.name}<Icon name="arrow" className="size-3.5 ltr:-scale-x-100" />
        </Link>
      </div>
      {children}
    </section>
  );
}

/** What stands in place of the rows of a part while they load: grey rows, and the words for a screen reader. */
export function PartLoading({ rows = 3, children }: { rows?: number; children: ReactNode }): JSX.Element {
  return <><p className="sr-only">{children}</p><LoadingRows rows={rows} /></>;
}

/** What stands in place of the rows of a part: why there are none. */
export function PartNote({ alert = false, children }: { alert?: boolean; children: ReactNode }): JSX.Element {
  return <p role={alert ? 'alert' : undefined} className={`border-t border-line py-4 ${alert ? 'text-warn' : 'text-muted'}`}>{children}</p>;
}
