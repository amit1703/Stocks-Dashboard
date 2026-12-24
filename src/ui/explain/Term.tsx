'use client';

import Link from 'next/link';
import { useEffect, useId, useLayoutEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import glossary from '@/content/glossary.json';

const EDGE = 8; // smallest gap in pixels between the popover and the side of the screen

/** A glossary term: dotted underline, with its short definition on hover, focus or tap. */
export function Term(props: { id: string; children: ReactNode }): JSX.Element {
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLSpanElement>(null);
  const popover = useRef<HTMLSpanElement>(null);
  const popoverId = useId();

  // Phones do not blur or un-hover on a tap elsewhere, so listen for it.
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!wrapper.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  // Move the popover left when the term sits near the right side of the screen.
  useLayoutEffect(() => {
    if (!open || !popover.current) return;
    const overflow = popover.current.getBoundingClientRect().right - (document.documentElement.clientWidth - EDGE);
    if (overflow > 0) popover.current.style.left = `${-overflow}px`;
  }, [open]);

  const entry = glossary.find((g) => g.id === props.id);
  if (!entry) return <span>{props.children}</span>;

  return (
    <span
      ref={wrapper}
      className="relative inline-block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? popoverId : undefined}
        onClick={() => setOpen(true)}
        className="cursor-help underline decoration-muted decoration-dotted underline-offset-4"
      >
        {props.children}
      </button>
      {open && (
        // The top padding keeps the pointer inside the wrapper on its way from the term to the link.
        <span ref={popover} id={popoverId} className="absolute left-0 top-full z-20 w-64 max-w-[calc(100vw-1rem)] pt-1">
          <span className="block rounded-lg border border-panel-border bg-bg p-3 text-left text-sm font-normal text-text shadow-lg">
            <span className="block">{entry.short}</span>
            <Link href={`/glossary#${entry.id}`} className="mt-2 inline-block text-accent">Glossary</Link>
          </span>
        </span>
      )}
    </span>
  );
}
