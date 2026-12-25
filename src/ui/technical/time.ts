import type { Lang } from '@/src/i18n/lang';
import type { Timeframe } from '@/src/technical/types';

const NEW_YORK = 'America/New_York';
const locale = (lang: Lang) => (lang === 'he' ? 'he-IL' : 'en-US');
const formatters = new Map<string, Intl.DateTimeFormat>();

/** Daily candles carry their date as midnight UTC. The time of an intraday one is real, and is shown as in New York. */
function format(t: number, timeframe: Timeframe, lang: Lang, options: Intl.DateTimeFormatOptions): string {
  const timeZone = timeframe === '1d' ? 'UTC' : NEW_YORK;
  const key = JSON.stringify([lang, timeZone, options]);
  let formatter = formatters.get(key);
  // The chart asks for many of these on every movement, and making a formatter is slow.
  if (!formatter) formatters.set(key, formatter = new Intl.DateTimeFormat(locale(lang), { ...options, timeZone }));
  return formatter.format(new Date(t * 1000));
}

export const formatBarDate = (t: number, timeframe: Timeframe, lang: Lang) =>
  format(t, timeframe, lang, { year: 'numeric', month: 'short', day: 'numeric' });

const formatBarHour = (t: number, timeframe: Timeframe, lang: Lang) =>
  format(t, timeframe, lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Dates of daily candles that stand together in a sentence. They carry the year only where it is not the same one. */
export function formatDays(times: number[], lang: Lang): string[] {
  const years = new Set(times.map((t) => new Date(t * 1000).getUTCFullYear()));
  return times.map((t) => (years.size > 1 ? formatBarDate(t, '1d', lang) : formatTick(t, 'day', '1d', lang)));
}

/** The date of a candle, with the hour on a chart finer than a day. */
export const formatBarTime = (t: number, timeframe: Timeframe, lang: Lang): string =>
  (timeframe === '1d' ? formatBarDate(t, timeframe, lang) : `${formatBarDate(t, timeframe, lang)}, ${formatBarHour(t, timeframe, lang)}`);

/** Where an anchored VWAP starts. A day is midnight UTC; any other time is an hour of a session. */
export const formatAnchor = (t: number, lang: Lang): string => formatBarTime(t, t % 86_400 === 0 ? '1d' : '1h', lang);

/** A label under the chart: a year, a month, a day or an hour, whichever changes there. */
export function formatTick(t: number, unit: 'year' | 'month' | 'day' | 'time', timeframe: Timeframe, lang: Lang): string {
  if (unit === 'time') return formatBarHour(t, timeframe, lang);
  if (unit === 'day') return format(t, timeframe, lang, { month: 'short', day: 'numeric' });
  return format(t, timeframe, lang, unit === 'year' ? { year: 'numeric' } : { month: 'short' });
}
