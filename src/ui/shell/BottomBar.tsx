'use client';

import Link from 'next/link';
import { useRef, type JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import { Icon } from './icons';
import { useScreens } from './NavLinks';
import { useCurrentPlace } from './useCurrentPlace';

/**
 * The screens on a phone: a bar that floats over the foot of the page, where a thumb reaches. The page fades out
 * behind it, so that a row is never cut by its edge.
 */
export function BottomBar({ className = '' }: { className?: string }): JSX.Element {
  const { nav } = useMessages().technical.shell;
  const screens = useScreens();
  const bar = useRef<HTMLElement>(null);
  const { style, moving } = useCurrentPlace(bar, screens.map(({ short, current }) => `${short}${current}`).join());
  return (
    <div className={`pointer-events-none fixed inset-x-0 bottom-0 z-40 ${className}`}>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-bg from-40% to-transparent" />
      <nav
        ref={bar} aria-label={nav.label}
        className="pointer-events-auto relative mx-3 mb-[calc(0.75rem+env(safe-area-inset-bottom))] flex gap-0.5 rounded-3xl border border-white/8 bg-panel/80 p-1.5 shadow-[0_12px_40px_rgb(0_0_0/0.6)] backdrop-blur-lg"
      >
        {/* Each link starts from the width of its own name and they share what is left, so that a long name is not cut. */}
        {/* The soft surface under the open screen travels to another screen when it opens. */}
        {style && (
          <span aria-hidden="true" style={style} className={`pointer-events-none absolute top-0 left-0 rounded-[18px] bg-white/8 motion-reduce:transition-none ${moving ? 'transition-[transform,width] duration-300 ease-out' : ''}`} />
        )}
        {screens.map(({ id, name, short, href, current }) => (
          <Link
            key={href} href={href} aria-label={name} aria-current={current ? 'page' : undefined}
            className={`relative flex min-h-13 min-w-0 flex-auto flex-col items-center justify-center gap-y-0.5 rounded-[18px] px-1 text-[10.5px] ${current ? `font-semibold text-text ${style ? '' : 'bg-white/8'}` : 'text-muted'}`}
          >
            <Icon name={id} />
            <span className="max-w-full truncate">{short}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
