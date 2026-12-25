import type { Level, Pivot } from './types';

const HALF_LIFE_BARS = 250;   // a touch this old counts half
const MIN_TOLERANCE = 0.005;  // of the last close
const MIN_TOUCHES = 2;
const YEAR = 252;
/** As a line of the interesting charts: how far apart its touches are, and how far the price went away between them. */
export const TOUCHES_APART = 15;   // sessions between the first touch and the last
export const PULLBACK = 2;         // in average daily ranges

export interface LevelContext {
  lastClose: number;
  atr: number;
  lastIndex: number;          // of the last candle, counted as Pivot.i is
  /** The highest and the lowest price of the last year. */
  year: { high: number; low: number };
  maxPerSide?: number;        // of those near the price
  maxFarPerSide?: number;     // of those further away, but still within the prices of the year
  maxDistancePct?: number;    // what counts as near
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

/** Whether the price turned there at least twice within the last year, and really went away in between. */
function isTested(group: Pivot[], pivots: Pivot[], { atr, lastIndex }: LevelContext): boolean {
  const places = group.map((pivot) => pivot.i).filter((i) => lastIndex - i < YEAR);
  const [first, last] = [Math.min(...places), Math.max(...places)];
  const price = meanPrice(group);
  return last - first >= TOUCHES_APART && pivots.some((pivot) => pivot.i > first && pivot.i < last && Math.abs(pivot.price - price) >= PULLBACK * atr);
}

/**
 * Support and resistance: prices where at least two pivots meet, and the high and the low of the year, where one is enough.
 * After a strong move the prices where a stock turned for months are far away, and they still count. An old or hardly
 * tested one is marked as weak: it is listed, but no sentence and no line of the chart calls it the nearest. Sorted by
 * price, highest first.
 */
export function findLevels(pivots: Pivot[], ctx: LevelContext): Level[] {
  const { lastClose, atr, lastIndex, year, maxPerSide = 4, maxFarPerSide = 2, maxDistancePct = 25 } = ctx;
  const tolerance = Math.max(atr / 2, lastClose * MIN_TOLERANCE);

  const isYearExtreme = ({ side, price }: Pivot) => price === (side === 'high' ? year.high : year.low);
  const levels = groupByPrice(pivots, tolerance)
    .filter((group) => group.length >= MIN_TOUCHES || isYearExtreme(group[0]))
    .map((group): Level => {
      const low = group[0].price;
      const high = group[group.length - 1].price;
      const price = Math.min(high, Math.max(low, meanPrice(group)));   // rounding can put the average of equal prices outside them
      return {
        id: `auto-${price.toFixed(2)}`, kind: kindOf(low, high, lastClose), price, low, high,
        touches: [...group].sort((a, b) => a.i - b.i),
        score: group.reduce((sum, pivot) => sum + 0.5 ** ((lastIndex - pivot.i) / HALF_LIFE_BARS), 0),
        origin: 'auto',
        ...(!group.some(isYearExtreme) && !isTested(group, pivots, ctx) && { weak: true as const }),
      };
    });

  const isNear = ({ price }: Level) => Math.abs(price / lastClose - 1) * 100 <= maxDistancePct;
  const strongest = (kind: Level['kind']) => {
    const ofKind = levels.filter((level) => level.kind === kind).sort((a, b) => Number(!!a.weak) - Number(!!b.weak) || b.score - a.score);
    const far = ofKind.filter((level) => !isNear(level) && !level.weak && level.high >= year.low && level.low <= year.high);
    const chosen = [...ofKind.filter(isNear).slice(0, maxPerSide), ...far.slice(0, maxFarPerSide)];
    const extreme = ofKind.find((level) => level.touches.some(isYearExtreme));
    return extreme && !chosen.includes(extreme) ? [...chosen, extreme] : chosen;
  };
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
