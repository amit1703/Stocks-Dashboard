import type { JSX } from 'react';

const WIDTH = 300;
const HEIGHT = 90;
const PAD = 5;

/** Closing prices without scales, with a dashed line to compare them with. Time runs from left to right in every language. */
export function MiniChart({ closes, guide, label }: { closes: number[]; guide: (number | null)[] | null; label: string }): JSX.Element | null {
  if (closes.length < 2) return null;
  const values = [...closes, ...(guide ?? []).filter((value) => value !== null)];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const x = (i: number) => (i * WIDTH) / (closes.length - 1);
  const y = (value: number) => PAD + (HEIGHT - 2 * PAD) * (max === min ? 0.5 : 1 - (value - min) / (max - min));
  const points = (line: (number | null)[]) => line.flatMap((value, i) => (value === null ? [] : `${x(i).toFixed(1)},${y(value).toFixed(1)}`)).join(' ');
  const shared = { fill: 'none', vectorEffect: 'non-scaling-stroke', strokeLinejoin: 'round' } as const;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="block h-28 w-full">
      {guide && <polyline points={points(guide)} {...shared} stroke="var(--muted)" strokeWidth={1.5} strokeDasharray="5 4" />}
      <polyline points={points(closes)} {...shared} stroke="#338ced" strokeWidth={2} />
    </svg>
  );
}
