import { XMLParser } from 'fast-xml-parser';
import { plainText } from '@/src/news/rss';
import type { Video } from './types';

const parser = new XMLParser({
  ignoreAttributes: true, parseTagValue: false, htmlEntities: true,
  isArray: (name, path) => String(path) === 'feed.entry' && name === 'entry',
});

/** YouTube's own feed of a channel. UULF in place of UC is its list of regular videos, without Shorts and live streams. */
export const feedUrl = (channelId: string) => `https://www.youtube.com/feeds/videos.xml?playlist_id=${channelId.replace(/^UC/, 'UULF')}`;

/** The latest 15 videos or so. Throws when the text is not such a feed. */
export function parseVideoFeed(xml: string, personId: string): Video[] {
  const feed = parser.parse(xml)?.feed;
  if (feed === undefined) throw new Error('The answer is not a YouTube feed');
  return ((feed.entry ?? []) as Record<string, unknown>[]).flatMap((entry) => {
    const id = String(entry['yt:videoId'] ?? '');
    const title = plainText(entry.title);
    const time = Date.parse(String(entry.published ?? ''));
    return /^[\w-]{11}$/.test(id) && title && !Number.isNaN(time) ? [{ id, personId, title, publishedAt: new Date(time).toISOString() }] : [];
  });
}

export const videoUrl = (id: string, at?: number | null) => `https://www.youtube.com/watch?v=${id}${at ? `&t=${at}s` : ''}`;
