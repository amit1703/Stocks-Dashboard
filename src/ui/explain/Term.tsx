'use client';

import Link from 'next/link';
import { useEffect, useId, useLayoutEffect, useRef, useState, type JSX, type ReactNode } from 'react';
import { getGlossary } from '@/src/explain/terms';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';

const EDGE = 8; // smallest gap in pixels between the popover and the side of the screen

/** A glossary term: dotted underline, with its short definition on hover, focus or tap. */
export function Term(props: { id: string; children: ReactNode }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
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

  // Move the popover sideways when it would leave the screen, or the dialog it is in.
  useLayoutEffect(() => {
    if (!open || !popover.current) return;
    const box = popover.current.getBoundingClientRect();
    const bounds = popover.current.closest('dialog')?.getBoundingClientRect()
      ?? { left: 0, right: document.documentElement.clientWidth };
    const shift = Math.max(bounds.left + EDGE - box.left, 0) - Math.max(box.right - (bounds.right - EDGE), 0);
    if (shift !== 0) popover.current.style.translate = `${shift}px`;
  }, [open]);

  const entry = getGlossary(lang).find((g) => g.id === props.id);
  if (!entry) return <span>{props.children}</span>;

  return (
    <span
      ref={wrapper}
      className="relative inline-block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        // Escape closes only the popover, not the dialog around it.
        e.preventDefault();
        setOpen(false);
      }}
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
        <span ref={popover} id={popoverId} className="absolute start-0 top-full z-20 w-64 max-w-[calc(100vw-1rem)] pt-1">
          <span className="block rounded-2xl border border-panel-border bg-panel p-4 text-start text-sm font-normal whitespace-normal text-text shadow-lg">
            <span className="block">{entry.short}</span>
            <Link href={`/glossary#${entry.id}`} className="mt-2 inline-block underline">{t.glossary}</Link>
          </span>
        </span>
      )}
    </span>
  );
}
