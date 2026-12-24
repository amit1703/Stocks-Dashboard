import { XMLParser } from 'fast-xml-parser';

export interface RssEntry { title: string; link: string; description: string; publishedAt: string; }

const parser = new XMLParser({
  ignoreAttributes: true, parseTagValue: false, htmlEntities: true,
  isArray: (name, path) => String(path) === 'rss.channel.item' && name === 'item',
});

/** Feeds put markup inside descriptions, sometimes escaped twice. */
export function plainText(value: unknown): string {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

/** Items without a title, a web address or a valid date are left out. Throws when the text is not an RSS feed. */
export function parseRss(xml: string): RssEntry[] {
  const channel = parser.parse(xml)?.rss?.channel;
  if (channel === undefined) throw new Error('The answer is not an RSS feed');
  return ((channel.item ?? []) as Record<string, unknown>[]).flatMap((item) => {
    const title = plainText(item.title);
    const link = String(item.link ?? '').trim();
    const time = Date.parse(String(item.pubDate ?? ''));
    if (!title || !/^https?:\/\//.test(link) || Number.isNaN(time)) return [];
    return [{ title, link, description: plainText(item.description), publishedAt: new Date(time).toISOString() }];
  });
}
