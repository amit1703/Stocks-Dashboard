import type { Candle, Timeframe } from './types';

const DAY = 86_400;
const OPEN = 9 * 60 + 30;       // minutes since midnight in New York
const AFTERNOON = 13 * 60 + 30; // where the second 4-hour candle starts
const CLOSE = 16 * 60;

const newYork = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

/** The date in New York (2026-12-24) and the minutes since its midnight, at `t` unix seconds. */
export function newYorkTime(t: number): { date: string; minutes: number } {
  const part = Object.fromEntries(newYork.formatToParts(t * 1000).map(({ type, value }) => [type, value]));
  return { date: `${part.year}-${part.month}-${part.day}`, minutes: Number(part.hour) * 60 + Number(part.minute) };
}

/** Whether an intraday bar of `stepMinutes` can start at `t`: on the grid from 09:30 and before 16:00 New York. */
export function isOnSessionGrid(t: number, stepMinutes: number): boolean {
  const { minutes } = newYorkTime(t);
  return t % 60 === 0 && minutes >= OPEN && minutes < CLOSE && (minutes - OPEN) % stepMinutes === 0;
}

/** Neighbouring candles with the same key, together. */
function groupBy(candles: Candle[], keyOf: (candle: Candle) => string | number): Candle[][] {
  const groups: Candle[][] = [];
  let current: string | number | undefined;
  for (const candle of candles) {
    const key = keyOf(candle);
    if (groups.length === 0 || key !== current) groups.push([]);
    groups[groups.length - 1].push(candle);
    current = key;
  }
  return groups;
}

function join(candles: Candle[]): Candle {
  return {
    t: candles[0].t,
    o: candles[0].o,
    h: Math.max(...candles.map((c) => c.h)),
    l: Math.min(...candles.map((c) => c.l)),
    c: candles[candles.length - 1].c,
    v: candles.reduce((sum, c) => sum + c.v, 0),
  };
}

/** One candle a week, Monday to Sunday, dated by the week's first session. */
export function aggregateWeekly(daily: Candle[]): Candle[] {
  // 1970-01-01 was a Thursday, so three days are added to make the weeks change on Monday.
  return groupBy(daily, ({ t }) => Math.floor((t / DAY + 3) / 7)).map(join);
}

/** Two candles a session from hourly ones: bars starting 09:30–12:30 New York, and 13:30–15:30. */
export function aggregateFourHour(hourly: Candle[]): Candle[] {
  const inSession = hourly.filter(({ t }) => {
    const { minutes } = newYorkTime(t);
    return minutes >= OPEN && minutes < CLOSE;
  });
  return groupBy(inSession, ({ t }) => {
    const { date, minutes } = newYorkTime(t);
    return `${date} ${minutes < AFTERNOON ? 'morning' : 'afternoon'}`;
  }).map(join);
}

/** Intraday candles grouped by New York date, oldest first. */
export function sessionsOf(intraday: Candle[]): Candle[][] {
  return groupBy(intraday, ({ t }) => newYorkTime(t).date);
}

/** Monday to Friday, 09:30–16:00 New York. Holidays and early closes are not known. */
export function isRegularSession(now: Date): boolean {
  const { date, minutes } = newYorkTime(now.getTime() / 1000);
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return weekday >= 1 && weekday <= 5 && minutes >= OPEN && minutes < CLOSE;
}

/** Whether the bar that starts at `lastT` had ended at `now`. For stored candles, pass the time they were fetched. */
export function isBarComplete(lastT: number, timeframe: Timeframe, now: Date): boolean {
  const seconds = now.getTime() / 1000;
  const today = newYorkTime(seconds);
  // A daily candle carries its New York date as 00:00 UTC.
  const bar = timeframe === '1d'
    ? { date: new Date(lastT * 1000).toISOString().slice(0, 10), minutes: OPEN }
    : newYorkTime(lastT);
  if (bar.date !== today.date) return bar.date < today.date;
  if (today.minutes >= CLOSE) return true;
  if (timeframe === '1h') return seconds >= lastT + 3600;
  return timeframe === '4h' && bar.minutes < AFTERNOON && today.minutes >= AFTERNOON;
}
