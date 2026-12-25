import type { JSX } from 'react';
import { seriesColor } from './seriesStyle';

const WIDTH = 300;
const HEIGHT = 90;
const GAP = 0.3; // of the room for one bar

/** Bars without scales, from zero, for a figure that is never negative. Time runs from left to right in every language. */
export function MiniBars({ values, label }: { values: (number | null)[]; label: string }): JSX.Element | null {
  const max = Math.max(...values.map((value) => value ?? 0));
  if (max <= 0) return null;
  const room = WIDTH / values.length;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="block h-20 w-full sm:h-28">
      {values.map((value, i) => {
        const height = (Math.max(value ?? 0, 0) / max) * HEIGHT;
        return <rect key={i} x={(i + GAP / 2) * room} y={HEIGHT - height} width={room * (1 - GAP)} height={height} fill={seriesColor(0)} />;
      })}
    </svg>
  );
}
