import type { JSX } from 'react';

const WIDTH = 300;
const HEIGHT = 90;
const PAD = 5;
// The colour is also here, because a browser that still has an older stylesheet would draw no line at all.
const GUIDE = 'var(--guide, #338ced)';

/**
 * Closing prices without scales, with a dashed line to compare them with and a dot where the price touched it.
 * Time runs from left to right in every language.
 */
export function MiniChart({ closes, guide, touches = [], label }: {
  closes: number[]; guide: (number | null)[] | null; touches?: { i: number; price: number }[]; label: string;
}): JSX.Element | null {
  if (closes.length < 2) return null;
  const values = [...closes, ...(guide ?? []).filter((value) => value !== null)];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (i: number) => (i * WIDTH) / (closes.length - 1);
  const y = (value: number) => PAD + (HEIGHT - 2 * PAD) * (max === min ? 0.5 : 1 - (value - min) / (max - min));
  const points = (line: (number | null)[]) => line.flatMap((value, i) => (value === null ? [] : `${x(i).toFixed(1)},${y(value).toFixed(1)}`)).join(' ');
  const shared = { fill: 'none', vectorEffect: 'non-scaling-stroke', strokeLinejoin: 'round' } as const;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="draw-in block size-full">
      {guide && <polyline points={points(guide)} {...shared} stroke={GUIDE} strokeWidth={1.5} strokeDasharray="5 4" />}
      {/* The price is grey, so that the line it is compared with is the only colour. */}
      <polyline points={points(closes)} {...shared} stroke="var(--soft)" strokeWidth={1.5} />
      {/* Lines without length and with round ends: circles would be stretched with the picture. */}
      {touches.map(({ i, price }) => (
        <path key={i} d={`M${x(i).toFixed(1)} ${y(price).toFixed(1)}h0`} {...shared} stroke={GUIDE} strokeWidth={6} strokeLinecap="round" />
      ))}
    </svg>
  );
}
