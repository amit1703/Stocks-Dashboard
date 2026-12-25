import type { JSX } from 'react';

const NAMES = ['w-28', 'w-40', 'w-24', 'w-36'];

/**
 * Grey rows in the shape of the rows that are on their way, so that the page shows where they will stand instead of
 * an empty space. They say nothing to a screen reader: what is loading is said in words beside them.
 */
export function LoadingRows({ rows = 3, className = '' }: { rows?: number; className?: string }): JSX.Element {
  return (
    <div aria-hidden="true" className={className}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-x-6 border-t border-line py-5">
          <span className="flex-1 space-y-2.5">
            <span className={`skeleton block h-4 ${NAMES[i % NAMES.length]}`} />
            <span className="skeleton block h-2.5 w-16" />
          </span>
          <span className="skeleton h-4 w-14" />
        </div>
      ))}
    </div>
  );
}

/**
 * Grey bars in the place of the largest words of a screen while they are on their way. It lies over the top of the
 * element around it, which holds the words themselves, hidden, so that nothing moves when they arrive.
 * label: also a small bar for the small line that stands above the words.
 */
export function LoadingTitle({ label = false }: { label?: boolean }): JSX.Element {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0">
      {label && <span className="skeleton mt-0.5 mb-3.5 block h-3.5 w-36" />}
      <span className="skeleton block h-8 w-[min(34rem,85%)] sm:h-10 lg:h-12" />
    </div>
  );
}
