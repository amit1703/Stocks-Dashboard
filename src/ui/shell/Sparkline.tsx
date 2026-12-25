import type { JSX } from 'react';

const WIDTH = 100;
const HEIGHT = 40;
const PAD = 5;

/**
 * A small line of how a figure moved, without scales. Time runs from left to right in every language.
 * The line is grey, so that only its last point can say something: green or red by `tone`, which is how the figure
 * beside it moved. The picture takes the size its class gives it, and the line stays as thin at every size.
 */
export function Sparkline({ values, label, tone, className = 'h-11 w-[132px]' }: {
  values: (number | null)[]; label: string; tone?: 'up' | 'down' | null; className?: string;
}): JSX.Element | null {
  const known = values.flatMap((value, i) => (value === null ? [] : [{ value, i }]));
  if (known.length < 2) return null;
  const min = Math.min(...known.map((p) => p.value));
  const max = Math.max(...known.map((p) => p.value));
  const x = (i: number) => PAD + (i * (WIDTH - 2 * PAD)) / (values.length - 1);
  const y = (value: number) => PAD + (HEIGHT - 2 * PAD) * (max === min ? 0.5 : 1 - (value - min) / (max - min));
  const end = known.at(-1)!;
  const shared = { fill: 'none', vectorEffect: 'non-scaling-stroke', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className={`draw-in shrink-0 overflow-visible ${className}`}>
      <polyline points={known.map((p) => `${x(p.i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')} {...shared} stroke="var(--soft)" strokeWidth={1.5} />
      {/* A line without length and with round ends: a circle would be stretched with the picture. */}
      <path
        d={`M${x(end.i).toFixed(1)} ${y(end.value).toFixed(1)}h0`} {...shared} strokeWidth={5.5}
        stroke={tone === 'up' ? 'var(--pos)' : tone === 'down' ? 'var(--neg)' : 'var(--soft)'}
      />
    </svg>
  );
}

/** Which way a change went, for the last point of the line. Nothing for no change or an unknown one. */
export const toneOf = (change: number | null | undefined): 'up' | 'down' | null => (!change ? null : change > 0 ? 'up' : 'down');
