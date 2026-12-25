import { useEffect, useState, type CSSProperties, type RefObject } from 'react';

interface Place { left: number; top: number; width: number; height: number; }

/**
 * Where the link of the open screen stands inside its bar, so that one mark can travel from link to link instead
 * of going out in one place and on in another. key: changes when another link is the open one, or when the words change.
 * style is null until the place is measured, and when no link is open: until then the link marks itself.
 * moving: false for the first place, which the mark takes without travelling to it.
 */
export function useCurrentPlace(bar: RefObject<HTMLElement | null>, key: string): { style: CSSProperties | null; moving: boolean } {
  const [place, setPlace] = useState<Place | null>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const measure = () => {
      const link = bar.current?.querySelector<HTMLElement>('[aria-current="page"]');
      setPlace(link ? { left: link.offsetLeft, top: link.offsetTop, width: link.offsetWidth, height: link.offsetHeight } : null);
    };
    measure();
    // The words are wider or narrower once the font has arrived, and the links move when the window does.
    void document.fonts?.ready.then(measure);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [bar, key]);

  useEffect(() => {
    if (!place) return setMoving(false);
    const frame = requestAnimationFrame(() => setMoving(true));
    return () => cancelAnimationFrame(frame);
  }, [place === null]);   // eslint-disable-line react-hooks/exhaustive-deps -- only whether there is a place, not where it is

  return {
    style: place && { width: place.width, height: place.height, transform: `translate(${place.left}px, ${place.top}px)` },
    moving,
  };
}
