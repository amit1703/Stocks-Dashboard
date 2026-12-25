'use client';

import { useLayoutEffect, useRef, useState, type JSX } from 'react';

const NUMBER = /\d[\d,]*(?:\.\d+)?/;
const LENGTH = 450;   // milliseconds

interface Figure { before: string; value: number; decimals: number; isGrouped: boolean; after: string; }

/** A written figure as what stands before its number, the number as it is written, and what stands after it. */
function read(text: string): Figure | null {
  const match = NUMBER.exec(text);
  if (!match) return null;
  const digits = match[0].replaceAll(',', '');
  return {
    before: text.slice(0, match.index), value: Number(digits), decimals: digits.split('.')[1]?.length ?? 0,
    isGrouped: match[0].includes(','), after: text.slice(match.index + match[0].length),
  };
}

const write = ({ before, decimals, isGrouped, after }: Figure, value: number) =>
  `${before}${value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: isGrouped })}${after}`;

/**
 * A figure that rolls from the one it replaces to the new one. The first figure of a page stands still: it rolls only
 * when the figure changes before the eyes, and only between two figures that are written alike, such as $115.8B and
 * $391.0B. Otherwise, and for a reader who asked for less motion, the new figure simply takes the place of the old one.
 */
export function Rolling({ text }: { text: string }): JSX.Element {
  const [between, setBetween] = useState<string | null>(null);   // what is shown on the way, null when the figure stands
  const last = useRef(text);

  // Before the page is painted, so that the new figure is not seen for a moment before it rolls.
  useLayoutEffect(() => {
    const from = read(last.current);
    const to = read(text);
    last.current = text;
    const isAlike = from && to && from.before === to.before && from.after === to.after && from.value !== to.value;
    if (!isAlike || !window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches) return;
    const start = performance.now();
    setBetween(write(to, from.value));
    let frame = requestAnimationFrame(function step(now: number) {
      const passed = Math.min(1, (now - start) / LENGTH);
      if (passed === 1) return setBetween(null);
      setBetween(write(to, from.value + (to.value - from.value) * (1 - (1 - passed) ** 3)));
      frame = requestAnimationFrame(step);
    });
    return () => { cancelAnimationFrame(frame); setBetween(null); };
  }, [text]);

  return <>{between ?? text}</>;
}
