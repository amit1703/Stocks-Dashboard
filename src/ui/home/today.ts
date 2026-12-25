import type { MarketIndex, WatchlistItem } from '@/src/contract/types';
import type { Messages } from '@/src/i18n/messages';
import { newYorkTime } from '@/src/technical/candles';
import { newestPriceDay } from '@/src/ui/shell/useWatchlistItems';

export type Move = 'up' | 'down' | 'flat' | 'mixed';
export interface Piece { text: string; tone?: 'up' | 'down' | 'name'; }

export const SOON = 7;             // days before a report in which it is worth a word
const DAY = 24 * 60 * 60 * 1000;
const SMALLEST = 0.0005;           // a smaller move shows as 0.0%
const FLAT = 0.001;

const newYorkDay = (now: number) => newYorkTime(now / 1000).date;

/** From today in New York, where the days of the reports are. */
export const daysUntil = (date: string, now = Date.now()): number => Math.round((Date.parse(date.slice(0, 10)) - Date.parse(newYorkDay(now))) / DAY);

/** The stocks that moved on the newest day. A price from an earlier day says nothing about it. */
export function movesOf(items: WatchlistItem[]): WatchlistItem[] {
  const day = newestPriceDay(items)?.slice(0, 10);
  return items.filter(({ price }) => price && price.asOf.slice(0, 10) === day && Math.abs(price.change ?? 0) >= SMALLEST);
}

export function marketMove(indexes: MarketIndex[]): Move | null {
  const changes = indexes.flatMap(({ change }) => change ?? []);
  if (changes.length === 0) return null;
  if (changes.every((change) => Math.abs(change) < FLAT)) return 'flat';
  // An index that hardly moved does not contradict the other.
  const [up, down] = [changes.some((change) => change >= FLAT), changes.some((change) => change <= -FLAT)];
  return up && down ? 'mixed' : up ? 'up' : 'down';
}

export const timeOfDay = (hour: number): 'morning' | 'afternoon' | 'evening' =>
  (hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening');

/** What there is to say about the day, one short sentence each, from the figures alone. What is not known is left out. */
export function aboutToday(indexes: MarketIndex[], items: WatchlistItem[], t: Messages['home'], now = Date.now()): Piece[][] {
  const sentences: Piece[][] = [];
  const move = marketMove(indexes);
  if (move) sentences.push(t.marketMoved(move, indexes[0].asOf.slice(0, 10) === newYorkDay(now)));

  const moves = movesOf(items);
  const up = moves.filter(({ price }) => price!.change! > 0).length;
  if (moves.length > 0) sentences.push(t.listMoved(up, moves.length - up));

  const [next] = items.filter(({ nextReport }) => nextReport && !nextReport.estimated)
    .sort((a, b) => a.nextReport!.date.localeCompare(b.nextReport!.date));
  if (next && daysUntil(next.nextReport!.date, now) <= SOON) sentences.push(t.reportSoon(next.name, daysUntil(next.nextReport!.date, now)));
  return sentences;
}
