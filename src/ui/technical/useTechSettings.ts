'use client';

import { CHANNEL_BARS, DEFAULT_SETTINGS, PIVOT_STRENGTHS, type TechSettings } from '@/src/technical/types';
import { useStored } from './useStored';

/** A value that is not offered falls back to the default. */
function parse(stored: unknown): TechSettings {
  const { pivotStrength, channelBars } = (typeof stored === 'object' && stored !== null ? stored : {}) as Partial<Record<keyof TechSettings, unknown>>;
  return {
    pivotStrength: PIVOT_STRENGTHS.find((n) => n === pivotStrength) ?? DEFAULT_SETTINGS.pivotStrength,
    channelBars: CHANNEL_BARS.find((n) => n === channelBars) ?? DEFAULT_SETTINGS.channelBars,
  };
}

export const useTechSettings = () => useStored('tech.settings', parse);
