import type { LineId } from '@/src/technical/types';
import { isolateLatin } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';
import sma200d from '@/content/technical/sma200d.json';
import sma200w from '@/content/technical/sma200w.json';
import ema21 from '@/content/technical/ema21.json';
import ema9 from '@/content/technical/ema9.json';
import volumeAvg50 from '@/content/technical/volumeAvg50.json';
import cci20 from '@/content/technical/cci20.json';
import volumeProfile from '@/content/technical/volumeProfile.json';
import anchoredVwap from '@/content/technical/anchoredVwap.json';
import levels from '@/content/technical/levels.json';
import trendLines from '@/content/technical/trendLines.json';
import channel from '@/content/technical/channel.json';
import volume from '@/content/technical/volume.json';
import earnings from '@/content/technical/earnings.json';
import sma200dHe from '@/content/he/technical/sma200d.json';
import sma200wHe from '@/content/he/technical/sma200w.json';
import ema21He from '@/content/he/technical/ema21.json';
import ema9He from '@/content/he/technical/ema9.json';
import volumeAvg50He from '@/content/he/technical/volumeAvg50.json';
import cci20He from '@/content/he/technical/cci20.json';
import volumeProfileHe from '@/content/he/technical/volumeProfile.json';
import anchoredVwapHe from '@/content/he/technical/anchoredVwap.json';
import levelsHe from '@/content/he/technical/levels.json';
import trendLinesHe from '@/content/he/technical/trendLines.json';
import channelHe from '@/content/he/technical/channel.json';
import volumeHe from '@/content/he/technical/volume.json';
import earningsHe from '@/content/he/technical/earnings.json';

/** What a chart can draw and explain: its lines, and the drawings that are not a single line. */
export type OverlayId = LineId | 'volumeProfile' | 'anchoredVwap' | 'levels' | 'trendLines' | 'channel' | 'volume' | 'earnings';

export const LEARN_PARTS = ['definition', 'calculation', 'howToRead', 'watchFor', 'ourRule'] as const;

export interface OverlayContent {
  title: string;
  /** One sentence, for the popover beside the overlay. */
  what: string;
  /** `ourRule` is the exact rule and default that this app follows. Change it together with the constant in src/technical/. */
  learnMore: Record<typeof LEARN_PARTS[number], string>;
}

const CONTENT: Record<OverlayId, OverlayContent> = {
  sma200d, sma200w, ema21, ema9, volumeAvg50, cci20, volumeProfile, anchoredVwap, levels, trendLines, channel, volume, earnings,
};

const HEBREW: Record<OverlayId, OverlayContent> = {
  sma200d: sma200dHe, sma200w: sma200wHe, ema21: ema21He, ema9: ema9He, volumeAvg50: volumeAvg50He, cci20: cci20He,
  volumeProfile: volumeProfileHe, anchoredVwap: anchoredVwapHe, levels: levelsHe, trendLines: trendLinesHe, channel: channelHe,
  volume: volumeHe, earnings: earningsHe,
};

export const OVERLAYS_WITH_HELP = Object.keys(CONTENT) as OverlayId[];

export function loadOverlayContent(id: OverlayId, lang: Lang = 'en'): OverlayContent {
  if (lang === 'en') return CONTENT[id];
  const { title, what, learnMore } = HEBREW[id];
  const parts = LEARN_PARTS.map((part) => [part, isolateLatin(learnMore[part])]);
  return { title: isolateLatin(title), what: isolateLatin(what), learnMore: Object.fromEntries(parts) };
}
