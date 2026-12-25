import { newYorkTime } from './candles';
import type { Mark } from './types';

const DAY = 86_400;

/** Where the owner started an Anchored VWAP. t is a day (00:00 UTC of its date) or the start of an intraday bar. */
export interface Anchor { id: string; t: number; markId: number; }

/** The day of a time, dated as daily candles are. */
export const sessionDay = (t: number) => (t % DAY === 0 ? t : Date.parse(`${newYorkTime(t).date}T00:00:00Z`) / 1000);

export const anchorsOf = (marks: Mark[]): Anchor[] =>
  marks.filter((mark) => mark.kind === 'anchor').map((mark) => ({ id: `anchor-${mark.id}`, t: mark.value, markId: mark.id }));
