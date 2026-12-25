import type { Level, TechnicalPageData } from '@/src/technical/types';

const AT_EXTREME = 5;   // percent from the high or the low of the year

/**
 * Short names as traders use them: R1 is the resistance nearest to the price, S1 the nearest support. A weak level has a letter only,
 * so that no number of a line on the chart seems to be missing. By level id.
 */
export function levelNames(levels: Level[]): Map<string, string> {
  const named = (kind: Level['kind'], letter: string, direction: 1 | -1) =>
    levels.filter((l) => l.kind === kind && !l.weak).sort((a, b) => direction * (a.price - b.price)).map((l, i): [string, string] => [l.id, `${letter}${i + 1}`]);
  const weak = (kind: Level['kind'], letter: string) => levels.filter((l) => l.kind === kind && l.weak).map((l): [string, string] => [l.id, letter]);
  return new Map([
    ...named('resistance', 'R', 1),
    ...named('support', 'S', -1),
    ...weak('resistance', 'R'),
    ...weak('support', 'S'),
    ...levels.filter((l) => l.kind === 'atPrice').map((l): [string, string] => [l.id, 'S/R']),
  ]);
}

/** The sides without any level, and whether that is because the price is at the edge of its year. A side that the owner hid is not named. */
export function emptySides({ levels, hiddenLevels, readout: { high52w, low52w } }: Pick<TechnicalPageData, 'levels' | 'hiddenLevels' | 'readout'>): { side: 'support' | 'resistance'; atExtreme: boolean }[] {
  const all = [...levels, ...hiddenLevels];
  return ([['resistance', high52w], ['support', low52w]] as const).filter(([side]) => !all.some((level) => level.kind === side))
    .map(([side, extreme]) => ({ side, atExtreme: Math.abs(extreme.pctAway) <= AT_EXTREME }));
}

export const LEVEL_COLORS: Record<Level['kind'], string> = {
  support: 'var(--candle-up)', resistance: 'var(--candle-down)', atPrice: 'var(--muted)',
};
