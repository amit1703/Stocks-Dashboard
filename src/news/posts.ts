import type { StoredNewsItem } from './types';

// Of Trump's posts, only those about the economy, tariffs and trade, or technology are kept, and those that name a
// company in the watchlist. A country or a war alone is not enough, since most of those posts say nothing to an investor.
const MARKET_POST = new RegExp(String.raw`\b(${[
  'tariffs?', 'trade (deal|war|talks|agreement|deficit)s?', 'interest rates?', 'inflation', 'the fed', 'federal reserve', 'econom(y|ic|ics)', 'stock markets?',
  's&p 500', 'nasdaq', 'dow jones', 'tax(es)? (cuts?|bill|hikes?)', 'jobs report', 'unemployment', 'sanctions?', 'oil', 'gas prices', 'chips?',
  'semiconductors?', 'artificial intelligence', 'data centers?', 'nvidia', 'ai',
].join('|')})\b`, 'i');

/** Not a repost, and about something that moves the market. */
export const isMarketPost = ({ title, summary, tickers }: Pick<StoredNewsItem, 'title' | 'summary' | 'tickers'>): boolean =>
  !title.startsWith('RT @') && (MARKET_POST.test(withoutLinks(`${title} ${summary}`)) || tickers.length > 0);

/** The address of a link says nothing to a reader, and the post itself is one press away. */
const withoutLinks = (text: string) => text.replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').replace(/[\s:]+$/, '').trim();

const withoutSpaces = (text: string) => text.replace(/\s/g, '');

/** Posts as they are shown. The others are returned as they are. */
export function tidyPosts<T extends StoredNewsItem>(items: T[]): T[] {
  return items.flatMap((item) => {
    if (item.source !== 'trump') return [item];
    if (!isMarketPost(item)) return [];
    const [title, summary] = [withoutLinks(item.title), withoutLinks(item.summary)];
    // The text of a post is usually also its title, with other spaces between its lines.
    return title ? [{ ...item, title, summary: withoutSpaces(summary).startsWith(withoutSpaces(title).slice(0, 80)) ? '' : summary }] : [];
  });
}
