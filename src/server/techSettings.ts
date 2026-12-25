import { CHANNEL_BARS, DEFAULT_SETTINGS, PIVOT_STRENGTHS, type TechSettings } from '@/src/technical/types';

/** A value that is not offered falls back to the default. */
export const settingsFromQuery = (query: URLSearchParams): TechSettings => ({
  pivotStrength: PIVOT_STRENGTHS.find((n) => String(n) === query.get('strength')) ?? DEFAULT_SETTINGS.pivotStrength,
  channelBars: CHANNEL_BARS.find((n) => String(n) === query.get('channel')) ?? DEFAULT_SETTINGS.channelBars,
});
