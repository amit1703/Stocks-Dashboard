import { plainText } from '@/src/news/rss';
import { feedUrl, parseVideoFeed } from './feed';
import type { Video } from './types';

type FetchText = (url: string) => Promise<string>;

const SITE = 'https://www.youtube.com';
const DAY = 24 * 60 * 60 * 1000;

export interface Channel { channelId: string; name: string; }

/** YouTube has no such page, or does not show it to everyone. Any other failure is passed on as it is. */
export class NotOnYouTubeError extends Error {}

async function page(fetchText: FetchText, url: string, missing = /answered 40[04]/): Promise<string> {
  try {
    return await fetchText(url);
  } catch (cause) {
    if (cause instanceof Error && missing.test(cause.message)) throw new NotOnYouTubeError(url, { cause });
    throw cause;
  }
}

/** `path` is what follows youtube.com/ in the address of the channel. */
export async function findChannel(path: string, fetchText: FetchText): Promise<Channel> {
  const html = await page(fetchText, `${SITE}/${path.split('/').map(encodeURIComponent).join('/').replace(/^%40/, '@')}?hl=en`);
  const channelId = html.match(/"externalId":"(UC[\w-]{22})"/)?.[1];
  const name = plainText(html.match(/<meta property="og:title" content="([^"]*)"/)?.[1]);
  if (!channelId || !name) throw new Error('The page of the channel has another form than expected');
  return { channelId, name };
}

/** The latest regular videos of a channel. Empty when it has only live streams or Shorts: YouTube then has no such list. */
export async function latestVideos(channelId: string, personId: string, fetchText: FetchText): Promise<Video[]> {
  try {
    return parseVideoFeed(await page(fetchText, feedUrl(channelId)), personId);
  } catch (error) {
    if (error instanceof NotOnYouTubeError) return [];
    throw error;
  }
}

/** How many videos a month a channel publishes, by its latest ones. Null when there are too few to tell. */
export function videosAMonth(videos: Video[], now: Date): number | null {
  if (videos.length < 3) return null;
  const oldest = Math.min(...videos.map(({ publishedAt }) => Date.parse(publishedAt)));
  return Math.max(1, Math.round(videos.length / Math.max(1, (now.getTime() - oldest) / DAY) * 30));
}

/** The day a video was published, from its page. "Premiered" and "Streamed live on" can stand before the date. */
export function publishedIn(html: string, now: Date): string | null {
  const exact = html.match(/"publishDate":"([^"]+)"/)?.[1] ?? html.match(/itemprop="datePublished" content="([^"]+)"/)?.[1];
  const shown = html.match(/"dateText":\{"simpleText":"([^"]+)"/)?.[1] ?? '';
  if (!exact && / ago$/.test(shown)) return now.toISOString(); // only in its first day
  const day = shown.match(/[A-Z][a-z]{2} \d{1,2}, \d{4}/)?.[0];
  const time = Date.parse(exact ?? (day ? `${day} UTC` : ''));
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export interface FoundVideo { title: string; publishedAt: string; channel: Channel; }

/** The title, day and channel of one video. */
export async function findVideo(id: string, fetchText: FetchText, now: Date): Promise<FoundVideo> {
  const address = encodeURIComponent(`${SITE}/watch?v=${id}`);
  // 401 and 403: the video is private.
  const about = JSON.parse(await page(fetchText, `${SITE}/oembed?format=json&url=${address}`, /answered 40[0134]/)) as { title?: string; author_url?: string };
  const path = about.author_url && new URL(about.author_url).pathname.slice(1);
  if (!about.title || !path) throw new Error('YouTube described the video in another form than expected');
  const publishedAt = async (): Promise<string> => {
    // The second address shows the same facts when YouTube does not open the first one to a program.
    for (const url of [`${SITE}/watch?v=${id}&hl=en`, `${SITE}/shorts/${id}?hl=en`]) {
      const found = publishedIn(await fetchText(url).catch(() => ''), now);
      if (found) return found;
    }
    throw new Error('The date of the video was not found');
  };
  const [channel, date] = await Promise.all([findChannel(decodeURIComponent(path), fetchText), publishedAt()]);
  return { title: about.title.trim(), publishedAt: date, channel };
}
