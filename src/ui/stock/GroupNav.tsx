'use client';

import { useEffect, useRef, useState, type JSX } from 'react';

export interface NavSection { id: string; title: string; }

const REACHED = 200; // pixels from the top of the screen: under the search bar and this one

/** Links to the parts of the page. They stay in reach while scrolling, and mark the part on the screen. */
export function GroupNav({ label, sections, className }: { label: string; sections: NavSection[]; className?: string }): JSX.Element {
  const [current, setCurrent] = useState<string | null>(null);
  const nav = useRef<HTMLElement>(null);
  const ids = sections.map(({ id }) => id).join(' ');

  useEffect(() => {
    const update = () => {
      const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const reached = ids.split(' ').filter((id) => {
        const top = document.getElementById(id)?.getBoundingClientRect().top;
        return top !== undefined && top <= (atEnd ? window.innerHeight : REACHED);
      });
      setCurrent(window.scrollY > 0 ? reached.at(-1) ?? null : null);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [ids]);

  // On a phone the links are wider than the screen. Only the bar itself is moved, never the page.
  useEffect(() => {
    const bar = nav.current;
    const link = bar?.querySelector('[aria-current]');
    if (!bar?.scrollBy || !link) return;
    const [outer, inner] = [bar.getBoundingClientRect(), link.getBoundingClientRect()];
    if (inner.left < outer.left || inner.right > outer.right) bar.scrollBy({ left: inner.left + inner.width / 2 - outer.left - outer.width / 2 });
  }, [current]);

  return (
    <nav ref={nav} aria-label={label} className={`flex gap-x-5 overflow-x-auto sm:gap-x-7 ${className ?? ''}`}>
      {sections.map(({ id, title }) => (
        <a
          key={id} href={`#${id}`} aria-current={current === id ? 'location' : undefined}
          className="flex min-h-11 items-center whitespace-nowrap text-muted hover:text-text aria-[current]:font-medium aria-[current]:text-text"
        >
          {title}
        </a>
      ))}
    </nav>
  );
}
