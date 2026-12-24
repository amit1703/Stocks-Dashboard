'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useEffect, useId, useLayoutEffect, useRef, useState, type JSX, type RefObject } from 'react';
import { loadOverlayContent, type OverlayId } from '@/src/explain/technicalContent';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { overlayPath, timeframeFromQuery } from '@/src/ui/shell/paths';

export type { OverlayId };

const GAP = 8; // pixels between the popover and its button, and the edge of the screen

function HelpPopover({ id, popoverId, button }: {
  id: OverlayId; popoverId: string; button: RefObject<HTMLButtonElement | null>;
}): JSX.Element {
  const t = useMessages();
  const { what } = loadOverlayContent(id, useLang());
  const ticker = useParams<{ ticker?: string }>()?.ticker;
  const timeframe = timeframeFromQuery({ tf: useSearchParams()?.get('tf') ?? undefined });
  const box = useRef<HTMLDivElement>(null);

  // The switches sit in a row that scrolls sideways and would cut the popover. The browser's top layer is never cut,
  // but it has to be placed by hand: under the button, or over it where there is no room below.
  useLayoutEffect(() => {
    const popover = box.current;
    if (!popover || !button.current) return;
    popover.showPopover?.(); // not in jsdom
    const at = button.current.getBoundingClientRect();
    const { width, height } = popover.getBoundingClientRect();
    const screen = document.documentElement;
    const start = screen.dir === 'rtl' ? at.right - width : at.left;
    const below = at.bottom + GAP;
    popover.style.left = `${Math.max(GAP, Math.min(start, screen.clientWidth - width - GAP))}px`;
    popover.style.top = `${below + height > screen.clientHeight ? Math.max(GAP, at.top - height - GAP) : below}px`;
  }, [button]);

  return (
    <div
      ref={box} id={popoverId} popover="manual"
      className="fixed inset-auto m-0 w-64 max-w-[calc(100vw-1rem)] rounded-2xl border border-panel-border bg-panel p-4 text-start text-sm font-normal whitespace-normal text-text shadow-lg"
    >
      <p>{what}</p>
      <Link href={overlayPath(id, ticker && decodeURIComponent(ticker), timeframe)} className="mt-2 inline-block underline">{t.learnMore}</Link>
    </div>
  );
}

/** A small "?" that explains an overlay in one sentence and links to the full explanation. */
export function OverlayHelp({ id }: { id: OverlayId }): JSX.Element {
  const { whatIs } = useMessages().technical.shell;
  const { title } = loadOverlayContent(id, useLang());
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const closeOutside = (event: PointerEvent) => { if (!wrapper.current?.contains(event.target as Node)) close(); };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    // The popover does not move with the page. Capturing also hears a row that scrolls sideways.
    document.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
      document.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <span ref={wrapper} className="inline-flex">
      <button
        ref={button} type="button" aria-label={whatIs(title)} aria-expanded={open} aria-controls={open ? popoverId : undefined}
        onClick={() => setOpen(!open)}
        className="flex size-6 cursor-pointer items-center justify-center rounded-full bg-panel text-xs text-muted hover:bg-panel-border hover:text-text"
      >
        <span aria-hidden="true">?</span>
      </button>
      {open && <HelpPopover id={id} popoverId={popoverId} button={button} />}
    </span>
  );
}
