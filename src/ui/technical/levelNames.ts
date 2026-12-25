import type { Level } from '@/src/technical/types';

/** Short names as traders use them: R1 is the resistance nearest to the price, S1 the nearest support. By level id. */
export function levelNames(levels: Level[]): Map<string, string> {
  const named = (kind: Level['kind'], letter: string, direction: 1 | -1) =>
    levels.filter((l) => l.kind === kind).sort((a, b) => direction * (a.price - b.price)).map((l, i): [string, string] => [l.id, `${letter}${i + 1}`]);
  return new Map([
    ...named('resistance', 'R', 1),
    ...named('support', 'S', -1),
    ...levels.filter((l) => l.kind === 'atPrice').map((l): [string, string] => [l.id, 'S/R']),
  ]);
}

export const LEVEL_COLORS: Record<Level['kind'], string> = {
  support: 'var(--candle-up)', resistance: 'var(--candle-down)', atPrice: 'var(--muted)',
};
