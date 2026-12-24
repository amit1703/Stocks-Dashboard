'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * A choice kept in this browser. Null until it is read, which happens after the first paint, because the server cannot
 * know it. `parse` gets undefined when nothing usable is stored, and must return the same function on every render.
 */
export function useStored<T>(key: string, parse: (stored: unknown) => T): [T | null, (value: T) => void] {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    let stored: unknown;
    try {
      stored = JSON.parse(localStorage.getItem(key) ?? 'null') ?? undefined;
    } catch {
      // Damaged, or the browser blocks storage: the defaults are used.
    }
    setValue(parse(stored));
  }, [key, parse]);
  const change = useCallback((next: T) => {
    setValue(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // The choice then holds until the page is left.
    }
  }, [key]);
  return [value, change];
}
