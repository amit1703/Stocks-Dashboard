import type { Level, Pivot } from './types';

const HALF_LIFE_BARS = 250;   // a touch this old counts half
const MIN_TOLERANCE = 0.005;  // of the last close
const MIN_TOUCHES = 2;

export interface LevelContext {
  lastClose: number;
  atr: number;
  lastIndex: number;          // of the last candle, counted as Pivot.i is
  maxPerSide?: number;
  maxDistancePct?: number;
}

const meanPrice = (pivots: Pivot[]) => pivots.reduce((sum, pivot) => sum + pivot.price, 0) / pivots.length;

/** Pivots at about the same price. A group stays narrower than twice the tolerance, so it cannot creep upwards. */
function groupByPrice(pivots: Pivot[], tolerance: number): Pivot[][] {
  const groups: Pivot[][] = [];
  for (const pivot of [...pivots].sort((a, b) => a.price - b.price)) {
    const group = groups.at(-1);
    if (group && pivot.price - meanPrice(group) <= tolerance && pivot.price - group[0].price < 2 * tolerance) group.push(pivot);
    else groups.push([pivot]);
  }
  return groups;
}

function kindOf(low: number, high: number, lastClose: number): Level['kind'] {
  if (high < lastClose) return 'support';
  if (low > lastClose) return 'resistance';
  return 'atPrice';
}

/** Support and resistance: prices where at least two pivots meet. Sorted by price, highest first. */
export function findLevels(pivots: Pivot[], ctx: LevelContext): Level[] {
  const { lastClose, atr, lastIndex, maxPerSide = 4, maxDistancePct = 25 } = ctx;
  const tolerance = Math.max(atr / 2, lastClose * MIN_TOLERANCE);

  const levels = groupByPrice(pivots, tolerance)
    .filter((group) => group.length >= MIN_TOUCHES)
    .map((group): Level => {
      const low = group[0].price;
      const high = group[group.length - 1].price;
      const price = Math.min(high, Math.max(low, meanPrice(group)));   // rounding can put the average of equal prices outside them
      return {
        id: `auto-${price.toFixed(2)}`, kind: kindOf(low, high, lastClose), price, low, high,
        touches: [...group].sort((a, b) => a.i - b.i),
        score: group.reduce((sum, pivot) => sum + 0.5 ** ((lastIndex - pivot.i) / HALF_LIFE_BARS), 0),
        origin: 'auto',
      };
    })
    .filter((level) => Math.abs(level.price / lastClose - 1) * 100 <= maxDistancePct);

  const strongest = (kind: Level['kind']) =>
    levels.filter((level) => level.kind === kind).sort((a, b) => b.score - a.score).slice(0, maxPerSide);
  return [...strongest('support'), ...strongest('resistance'), ...levels.filter((level) => level.kind === 'atPrice')]
    .sort((a, b) => b.price - a.price);
}

/** A level the owner added. */
export function manualLevel(price: number, lastClose: number, markId: number): Level {
  return {
    id: `manual-${markId}`, kind: kindOf(price, price, lastClose), price, low: price, high: price,
    touches: [], score: 0, origin: 'manual', markId,
  };
}

/** Sets apart the automatic levels whose zone holds a price the owner has hidden. */
export function hideLevels(levels: Level[], hiddenPrices: number[]): { shown: Level[]; hidden: Level[] } {
  const isHidden = (level: Level) =>
    level.origin === 'auto' && hiddenPrices.some((price) => price >= level.low && price <= level.high);
  return { shown: levels.filter((level) => !isHidden(level)), hidden: levels.filter(isHidden) };
}
