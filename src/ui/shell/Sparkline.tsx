import type { JSX } from 'react';

const WIDTH = 132;
const HEIGHT = 44;
const PAD = 5;

/** A small line of how a figure moved, without scales. Time runs from left to right in every language. */
export function Sparkline({ values, label }: { values: (number | null)[]; label: string }): JSX.Element | null {
  const known = values.flatMap((value, i) => (value === null ? [] : [{ value, i }]));
  if (known.length < 2) return null;
  const min = Math.min(...known.map((p) => p.value));
  const max = Math.max(...known.map((p) => p.value));
  const x = (i: number) => PAD + (i * (WIDTH - 2 * PAD)) / (values.length - 1);
  const y = (value: number) => PAD + (HEIGHT - 2 * PAD) * (max === min ? 0.5 : 1 - (value - min) / (max - min));
  const end = known.at(-1)!;
  return (
    <svg role="img" aria-label={label} width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="shrink-0">
      <polyline
        points={known.map((p) => `${x(p.i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')}
        fill="none" stroke="#338ced" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      />
      <circle cx={x(end.i)} cy={y(end.value)} r={3.5} fill="#338ced" />
    </svg>
  );
}
