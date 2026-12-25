import type { WatchlistItem } from '@/src/contract/types';
import { formatDay } from '@/src/i18n/labels';
import type { Lang } from '@/src/i18n/lang';
import type { Messages } from '@/src/i18n/messages';
import { newYorkTime } from '@/src/technical/candles';
import { newestPriceDay } from '@/src/ui/shell/useWatchlistItems';

export interface Piece { text: string; tone?: 'up' | 'down' | 'mixed' | 'name' | 'setup'; }

export const SOON = 7;             // days before a report in which it is marked
const REPORTS_AHEAD = 14;          // days in which reports have a part of their own
const DAY = 24 * 60 * 60 * 1000;
const SMALLEST = 0.0005;           // a smaller move shows as 0.0%

const newYorkDay = (now: number) => newYorkTime(now / 1000).date;

/** From today in New York, where the days of the reports are. */
export const daysUntil = (date: string, now = Date.now()): number => Math.round((Date.parse(date.slice(0, 10)) - Date.parse(newYorkDay(now))) / DAY);

/** The stocks that moved on the newest day. A price from an earlier day says nothing about it. */
export function movesOf(items: WatchlistItem[]): WatchlistItem[] {
  const day = newestPriceDay(items)?.slice(0, 10);
  return items.filter(({ price }) => price && price.asOf.slice(0, 10) === day && Math.abs(price.change ?? 0) >= SMALLEST);
}

export const timeOfDay = (hour: number): 'morning' | 'afternoon' | 'evening' =>
  (hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening');

/** Whether the newest prices are of today, and not of the last trading day before it. */
export const isOfToday = (items: WatchlistItem[], now = Date.now()): boolean => newestPriceDay(items)?.slice(0, 10) === newYorkDay(now);

const byReport = (items: WatchlistItem[]): WatchlistItem[] =>
  items.filter((item) => item.nextReport).sort((a, b) => a.nextReport!.date.localeCompare(b.nextReport!.date));

/** The reports of the coming two weeks, the nearest first. */
export const nearReports = (items: WatchlistItem[], now = Date.now()): WatchlistItem[] =>
  byReport(items).filter(({ nextReport }) => daysUntil(nextReport!.date, now) <= REPORTS_AHEAD);

/**
 * What there is to say about the day, one short sentence each, from the figures alone. What is not known is left out, and
 * so is what the page shows anyway: the market, and the next report when it is near.
 */
export function aboutToday(items: WatchlistItem[], t: Messages['home'], lang: Lang, now = Date.now()): Piece[][] {
  const sentences: Piece[][] = [];
  const moves = movesOf(items);
  const up = moves.filter(({ price }) => price!.change! > 0).length;
  if (moves.length > 0) sentences.push(t.listMoved(up, moves.length - up, isOfToday(items, now)));

  const [next] = byReport(items);
  if (next && nearReports(items, now).length === 0) {
    const { date, estimated } = next.nextReport!;
    sentences.push(t.nextReport(next.name, estimated ? t.around(formatDay(date, lang)) : t.inDays(daysUntil(date, now))));
  }
  return sentences;
}
