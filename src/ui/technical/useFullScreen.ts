'use client';

import { useCallback, useEffect, useState, type RefObject } from 'react';

/**
 * Lets one part of the page fill the screen. The part is laid over the page by its own styles, which also works where the
 * browser has no full screen for an element, such as on an iPhone; elsewhere the browser hides its own bars too.
 */
export function useFullScreen(element: RefObject<HTMLElement | null>): [boolean, (full: boolean) => void] {
  const [full, setFull] = useState(false);

  const change = useCallback((next: boolean) => {
    setFull(next);
    // Refused, for example inside a frame: the part still covers the page.
    if (next) element.current?.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, [element]);

  useEffect(() => {
    if (!full) return;
    const onChange = () => { if (!document.fullscreenElement) setFull(false); };
    const onKey = (event: KeyboardEvent) => {
      // An open menu closes first.
      if (event.key === 'Escape' && !element.current?.querySelector('[aria-expanded="true"], [role="dialog"]')) change(false);
    };
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    document.addEventListener('fullscreenchange', onChange);
    window.addEventListener('keydown', onKey, { capture: true });
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('fullscreenchange', onChange);
      window.removeEventListener('keydown', onKey, { capture: true });
    };
  }, [full, change, element]);

  return [full, change];
}
