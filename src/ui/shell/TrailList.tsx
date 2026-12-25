'use client';
import { useRef, type JSX, type PointerEvent, type ReactNode } from 'react';

/** What a row puts on the part of it that the soft surface covers. */
export const TRAIL_ROW = { 'data-trail-row': '' } as const;

/**
 * A list whose soft surface under the pointer travels from row to row, instead of going out on one row and on in the next.
 * A row marks the part of it that the surface covers with TRAIL_ROW. Only for a mouse: a finger does not rest on a row.
 */
export function TrailList({ className = '', children }: { className?: string; children: ReactNode }): JSX.Element {
  const list = useRef<HTMLUListElement>(null);
  const frame = useRef(0);

  const over = (event: PointerEvent<HTMLUListElement>) => {
    const el = list.current;
    const row = event.pointerType === 'mouse' ? (event.target as Element).closest('li')?.querySelector<HTMLElement>('[data-trail-row]') : null;
    if (!el || !row || !el.contains(row)) return;
    const from = el.getBoundingClientRect();
    const to = row.getBoundingClientRect();
    el.style.setProperty('--trail-x', `${to.left - from.left}px`);
    el.style.setProperty('--trail-y', `${to.top - from.top}px`);
    el.style.setProperty('--trail-w', `${to.width}px`);
    el.style.setProperty('--trail-h', `${to.height}px`);
    if (el.dataset.trail) return;
    // The surface comes on where the pointer is, and travels only from there.
    el.dataset.trail = 'on';
    frame.current = requestAnimationFrame(() => { if (el.dataset.trail) el.dataset.trail = 'moving'; });
  };

  const leave = () => {
    cancelAnimationFrame(frame.current);
    delete list.current?.dataset.trail;
  };

  return <ul ref={list} onPointerOver={over} onPointerLeave={leave} className={`trail ${className}`}>{children}</ul>;
}
