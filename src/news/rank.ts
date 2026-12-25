import type { NewsKind, NewsLink, NewsStory, StoredNewsItem } from './types';

const HOUR = 60 * 60 * 1000;
// Most filings are routine, so one stands beside the news of its day and not above it.
const BASE: Record<NewsKind, number> = { filing: 5, official: 40, article: 20 };
const STOP = new Set('a an and are as at be by for from has have how in is it its of on or says that the this to was what why will with'.split(' '));
// Wording typical of stock-picking columns and of articles made by a program, which report nothing new.
// '5 cheap stocks' is a list, and 'S&P 500 falls as stocks slide' is not.
const OPINION = new RegExp([
  String.raw`\b(better .*(stock|buy)|stocks? (to|with) (buy|consider|watch|own|avoid|hold|sell|over \d)|(best|top)( [\w&-]+){0,4} (stocks?|picks?|etfs?)|(?<!s&p )\d+ ((?!(as|after|while|when|and) )[\w&-]+ ){0,5}(stocks|etfs)|should you buy|is .* a buy|vs\.|millionaire|price prediction)`,
  String.raw`\b(if you['’]d invested|here['’]s (why|what|how)|what you (need to|should) know|facts to (consider|know)|trending stock|(bull|bear) of the day|jim cramer|fair value|undervalued|overvalued)\b`,
  String.raw`\b((exceeds|beats|tops|lags) market returns|(outperform|lap|trail|outpace)(s|d|ed) (the )?(broader|stock) market|could (double|triple|soar)|according to wall street|is a buy|can['’]t-miss|will impact .* investors|market forecast to|stock and .* picks)\b`,
  String.raw`\?$`,
].join('|'), 'i');

// An article about one place in a list of stocks to buy has an ordinary title, and names the list in its first lines.
const FROM_LIST = /\b\d+ ([\w&-]+ ){0,5}(stocks|etfs) (to (buy|own|watch|consider)|according to)\b/i;

// Sites that mostly publish such columns, and sites about crypto. Finnhub gives names in place of addresses.
const WEAK_PUBLISHERS = new Set([
  'fool', 'themotleyfool', 'motleyfool', '247wallst', 'tikr', 'trefis', 'zacks', 'simplywallst', 'stocktwits', 'seekingalpha', 'marketbeat',
  'insidermonkey', 'investorplace', 'gurufocus', 'barchart', 'chartmill', 'fintel', 'stockstory', 'finbold',
  'beincrypto', 'cryptoprowl', 'cointelegraph', 'coindesk', 'decrypt', 'newsbtc', 'bitcoinist', 'cryptoslate', 'utoday', 'cryptonews', 'ambcrypto',
]);
const publisherKey = (publisher: string) => publisher.toLowerCase().replace(/\.com$/, '').replace(/[^a-z0-9]/g, '');

const isWeak = ({ kind, title, summary, publisher }: StoredNewsItem) =>
  kind === 'article' && (OPINION.test(title) || FROM_LIST.test(summary) || WEAK_PUBLISHERS.has(publisherKey(publisher)));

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
  if (isWeak(item)) score -= 20;   // so that a better article leads the story when there is one
  if (item.source === 'trump') score -= 15;
  return score;
}

const linkOf = ({ publisher, title, url, publishedAt }: NewsLink): NewsLink => ({ publisher, title, url, publishedAt });

interface Group { items: StoredNewsItem[]; words: Set<string> }

/**
 * Joins the articles about one story and puts the most important stories first. A story loses a point an hour.
 * Stories that only weak sources tell come after all the others.
 */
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
    // Of two that are equal, not the one from Finnhub, which may not be sent for translation.
    const lead = scored.reduce((best, next) => (next.score > best.score
      || (next.score === best.score && best.item.source === 'finnhub' && next.item.source !== 'finnhub') ? next : best));
    const newest = Math.max(...all.map((item) => Date.parse(item.publishedAt)));
    const story: NewsStory = {
      ...linkOf(lead.item), id: lead.item.id, kind: lead.item.kind, summary: lead.item.summary,
      topics: [...new Set(all.flatMap((item) => item.topics))],
      tickers: watchlist.filter((ticker) => all.some((item) => item.tickers.some((t) => t.ticker === ticker))),
      isNew: all.some(isNew),
      others: all.filter((item) => item !== lead.item).map(linkOf),
    };
    if (isWeak(lead.item)) story.weak = true;
    return { story, rank: lead.score - (now.getTime() - newest) / HOUR };
  }).sort((a, b) => Number(a.story.weak ?? false) - Number(b.story.weak ?? false) || b.rank - a.rank).map(({ story }) => story);
}
