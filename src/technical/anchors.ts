import { newYorkTime } from './candles';
import type { AnchorKind, Candle, Mark } from './types';

const DAY = 86_400;
const YEAR_BARS = 252;
const CLOSE = 16 * 60;   // minutes since midnight in New York

/** Where an Anchored VWAP starts. t is a day (00:00 UTC of its date) or, when the owner chose an hour, the start of that bar. */
export interface Anchor { id: string; kind: AnchorKind; t: number; markId?: number; }

const midnight = (date: string) => Date.parse(`${date}T00:00:00Z`) / 1000;

/** The day of a time, dated as daily candles are. */
export const sessionDay = (t: number) => (t % DAY === 0 ? t : midnight(newYorkTime(t).date));

/** The first session that could react to results: the same day, or the next one when they came at or after the close. */
function reactionTo(acceptedAt: string, daily: Candle[]): Candle | undefined {
  const { date, minutes } = newYorkTime(Date.parse(acceptedAt) / 1000);
  const day = midnight(date);
  return daily.find(({ t }) => (minutes >= CLOSE ? t > day : t >= day));
}

/** `resultsAt`: when results were filed, as ISO times. Results that no session has reacted to yet are passed over. */
export function findAnchors(daily: Candle[], resultsAt: string[], marks: Mark[]): Anchor[] {
  const last = daily[daily.length - 1];
  const firstOfYear = Date.UTC(new Date(last.t * 1000).getUTCFullYear(), 0, 1) / 1000;
  const year = daily.slice(-YEAR_BARS);
  const pick = (better: (a: Candle, b: Candle) => boolean) => year.reduce((best, bar) => (better(bar, best) ? bar : best));
  const results = [...resultsAt].sort().reverse()
    .filter((at) => sessionDay(Math.floor(Date.parse(at) / 1000)) >= daily[0].t)
    .map((at) => reactionTo(at, daily)).find((bar) => bar !== undefined);

  const automatic = (kind: AnchorKind, bar: Candle): Anchor => ({ id: kind, kind, t: bar.t });
  return [
    automatic('ytd', daily.find(({ t }) => t >= firstOfYear)!),
    automatic('high52w', pick((a, b) => a.h > b.h)),
    automatic('low52w', pick((a, b) => a.l < b.l)),
    ...(results ? [automatic('earnings', results)] : []),
    ...marks.filter((mark) => mark.kind === 'anchor')
      .map((mark): Anchor => ({ id: `custom-${mark.id}`, kind: 'custom', t: mark.value, markId: mark.id })),
  ];
}
