import type { NewsKind, NewsLink, NewsStory, StoredNewsItem } from './types';

const HOUR = 60 * 60 * 1000;
const BASE: Record<NewsKind, number> = { filing: 60, official: 40, article: 20 };
const STOP = new Set('a an and are as at be by for from has have how in is it its of on or says that the this to was what why will with'.split(' '));
// Wording typical of stock-picking columns, which report nothing new.
const OPINION = /\b(better .*(stock|buy)|stocks? to buy|should you buy|is .* a buy|vs\.|millionaire|price prediction|if you'd invested|here's why)|\?$/i;

// Sites that mostly publish such columns.
const COLUMNISTS = new Set(['fool.com', '247wallst.com', 'tikr.com', 'trefis.com', 'zacks.com', 'simplywall.st', 'stocktwits.com']);

const wordsOf = (title: string) => new Set(
  title.toLowerCase().replace(/['’]s\b/g, '').split(/[^a-z0-9]+/).filter((word) => word.length > 1 && !STOP.has(word)));

/** Two articles tell the same story when at least half of the words in their titles are shared. */
function sameStory(a: Set<string>, b: Set<string>): boolean {
  let shared = 0;
  for (const word of a) if (b.has(word)) shared++;
  return shared >= 3 && shared / (a.size + b.size - shared) >= 0.5;
}

function scoreOf(item: StoredNewsItem, watched: Set<string>, otherPublishers: number): number {
  let score = BASE[item.kind];
  if (/Quarterly results|Executive|agreement|Quarterly report|Annual report|Bankruptcy|relied on/.test(item.kind === 'filing' ? item.title : '')) score += 15;
  if (item.tickers.some((t) => watched.has(t.ticker) && t.named)) score += 20;
  else if (item.general) score += 10;
  else score -= 5;                           // about a company in the watchlist only in passing
  score += Math.min(otherPublishers * 10, 30) + Math.min(item.topics.length * 4, 8);
  if (item.kind === 'article' && (OPINION.test(item.title) || COLUMNISTS.has(item.publisher))) score -= 20;
  if (item.source === 'trump') score -= 15;
  return score;
}

const linkOf = ({ publisher, title, url, publishedAt }: NewsLink): NewsLink => ({ publisher, title, url, publishedAt });

interface Group { items: StoredNewsItem[]; words: Set<string> }

/** Joins the articles about one story and puts the most important stories first. A story loses a point an hour. */
export function rankStories(items: StoredNewsItem[], watchlist: string[], newSince: string | null, now: Date): NewsStory[] {
  const watched = new Set(watchlist);
  const groups: Group[] = [];
  for (const item of [...items].sort((a, b) => a.publishedAt.localeCompare(b.publishedAt))) {
    const words = wordsOf(item.title);
    const group = item.kind === 'article' && groups.find((g) => g.items[0].kind === 'article'
      && Date.parse(item.publishedAt) - Date.parse(g.items[0].publishedAt) <= 48 * HOUR && sameStory(g.words, words));
    if (group) group.items.push(item);
    else groups.push({ items: [item], words });
  }

  const isNew = (item: StoredNewsItem) => newSince !== null && item.firstSeenAt > newSince
    // Starring a company brings in its older news, which is not new.
    && Date.parse(item.publishedAt) > Date.parse(newSince) - 24 * HOUR;

  return groups.map(({ items: all }) => {
    const publishers = new Set(all.map((item) => item.publisher));
    const scored = all.map((item) => ({ item, score: scoreOf(item, watched, publishers.size - 1) }));
    const lead = scored.reduce((best, next) => (next.score > best.score ? next : best));
    const newest = Math.max(...all.map((item) => Date.parse(item.publishedAt)));
    const story: NewsStory = {
      ...linkOf(lead.item), id: lead.item.id, kind: lead.item.kind, summary: lead.item.summary,
      topics: [...new Set(all.flatMap((item) => item.topics))],
      tickers: watchlist.filter((ticker) => all.some((item) => item.tickers.some((t) => t.ticker === ticker))),
      isNew: all.some(isNew),
      others: all.filter((item) => item !== lead.item).map(linkOf),
    };
    return { story, rank: lead.score - (now.getTime() - newest) / HOUR };
  }).sort((a, b) => b.rank - a.rank).map(({ story }) => story);
}
