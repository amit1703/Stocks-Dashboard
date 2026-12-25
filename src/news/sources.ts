import { z } from 'zod';
import type { TickerRow } from '@/src/store/tickers';
import { parseFilings } from './filings';
import { isMarketPost } from './posts';
import { parseRss, plainText, type RssEntry } from './rss';
import { isAboutMarket, namesCompany, topicsOf } from './topics';
import type { NewsItem, NewsKind, NewsSourceId } from './types';

const DAY = 24 * 60 * 60 * 1000;

export interface NewsFetch {
  text(url: string): Promise<string>;
  json(url: string): Promise<unknown>;
  secJson(url: string): Promise<unknown>;
}
export interface NewsRequest { source: NewsSourceId; load(): Promise<NewsItem[]>; }
export const SOURCE_NAMES: Record<NewsSourceId, string> = {
  sec: 'SEC filings', finnhub: 'Finnhub', yahoo: 'Yahoo Finance', fed: 'Federal Reserve',
  nvidia: 'Nvidia newsroom', trump: "Trump's posts", marketwatch: 'MarketWatch',
  wsj: 'The Wall Street Journal',
};

async function defaultText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; rss-reader)' }, signal: AbortSignal.timeout(15_000),
  });
  // The host only: the Finnhub key is part of its address.
  if (!response.ok) throw new Error(`${new URL(url).hostname} answered ${response.status}`);
  return response.text();
}
export const defaultFetch = {
  text: defaultText,
  json: async (url: string): Promise<unknown> => JSON.parse(await defaultText(url)),
};

const hostOf = (url: string) => new URL(url).hostname.replace(/^www\./, '');
export function idOf(url: string): string {
  const { hostname, pathname } = new URL(url);
  return `${hostname.replace(/^www\./, '')}${pathname.replace(/\/$/, '')}`;
}

function toItem(entry: RssEntry, source: NewsSourceId, kind: NewsKind, publisher: string, companies: TickerRow[], from?: TickerRow): NewsItem {
  const text = `${entry.title} ${entry.description}`;
  const about = companies.filter((company) => company === from || namesCompany(text, company.ticker, company.name));
  return {
    id: idOf(entry.link), source, kind, publisher, title: entry.title,
    summary: entry.description === entry.title ? '' : entry.description,
    url: entry.link, publishedAt: entry.publishedAt, topics: topicsOf(text), general: !from,
    tickers: about.map(({ ticker, name }) => ({ ticker, named: namesCompany(entry.title, ticker, name) })),
  };
}

const yahooUrl = (symbol: string) =>
  `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(symbol)}&region=US&lang=en-US`;

const finnhubSchema = z.array(z.object({
  datetime: z.number(), headline: z.string(), source: z.string(), summary: z.string(), url: z.string(),
}));

interface RequestOptions { hasSecContact: boolean; finnhubKey?: string; now: Date; }

const day = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The requests for the news of one company. `companies` are those whose names are looked for in the text. */
export function companyRequests(company: TickerRow, companies: TickerRow[], fetch: NewsFetch, options: RequestOptions): NewsRequest[] {
  const { now, finnhubKey } = options;
  const rss = async (url: string) => parseRss(await fetch.text(url));
  return [
    ...(options.hasSecContact ? [{ source: 'sec' as const, load: async () => parseFilings(
      await fetch.secJson(`https://data.sec.gov/submissions/CIK${company.cik}.json`), company, new Date(now.getTime() - 30 * DAY)) }] : []),
    { source: 'yahoo', load: async () => (await rss(yahooUrl(company.ticker)))
      .map((entry) => toItem(entry, 'yahoo', 'article', hostOf(entry.link), companies, company)) },
    ...(finnhubKey ? [{ source: 'finnhub' as const, load: async () => finnhubSchema.parse(await fetch.json(
      `https://finnhub.io/api/v1/company-news?symbol=${encodeURIComponent(company.ticker.replace('-', '.'))}&from=${day(now.getTime() - 3 * DAY)}&to=${day(now.getTime())}&token=${finnhubKey}`))
      .filter((a) => a.headline.trim() && /^https?:\/\//.test(a.url))
      .map((a) => {
        const entry = { title: plainText(a.headline), link: a.url, description: plainText(a.summary), publishedAt: new Date(a.datetime * 1000).toISOString() };
        // Finnhub links through its own address, which carries the article in the query.
        return { ...toItem(entry, 'finnhub', 'article', a.source || hostOf(a.url), companies, company), id: hostOf(a.url) === 'finnhub.io' ? a.url : idOf(a.url) };
      }) }] : []),
  ];
}

/** Every request of one refresh. Each can fail without affecting the others. */
export function newsRequests(
  companies: TickerRow[], fetch: NewsFetch, options: RequestOptions,
): NewsRequest[] {
  const rss = async (url: string) => parseRss(await fetch.text(url));

  return [
    ...companies.flatMap((company) => companyRequests(company, companies, fetch, options)),
    { source: 'yahoo', load: async () => (await rss(yahooUrl('^GSPC')))
      .map((entry) => toItem(entry, 'yahoo', 'article', hostOf(entry.link), companies)).filter((item) => item.topics.length > 0) },
    { source: 'marketwatch', load: async () => (await rss('https://feeds.content.dowjones.io/public/rss/mw_topstories'))
      .map((entry) => toItem(entry, 'marketwatch', 'article', 'MarketWatch', companies)).filter((item) => item.topics.length > 0) },
    // The feeds above are mostly about single companies and personal finance. These two say how the market itself moved.
    { source: 'yahoo', load: async () => (await rss(yahooUrl('^VIX')))
      .map((entry) => toItem(entry, 'yahoo', 'article', hostOf(entry.link), companies)).filter((item) => isAboutMarket(item.title)) },
    { source: 'wsj', load: async () => (await rss('https://feeds.content.dowjones.io/public/rss/RSSMarketsMain'))
      .map((entry) => toItem(entry, 'wsj', 'article', 'The Wall Street Journal', companies)).filter((item) => item.topics.length > 0 || isAboutMarket(item.title)) },
    ...['press_monetary', 'speeches'].map((feed): NewsRequest => ({ source: 'fed', load: async () =>
      (await rss(`https://www.federalreserve.gov/feeds/${feed}.xml`)).map((entry): NewsItem => {
        const item = toItem(entry, 'fed', 'official', 'Federal Reserve', companies);
        return { ...item, topics: [...new Set(['macro' as const, ...item.topics])] };
      }) })),
    { source: 'nvidia', load: async () => (await rss('https://nvidianews.nvidia.com/releases.xml')).map((entry): NewsItem => {
      const item = toItem(entry, 'nvidia', 'official', 'Nvidia', companies);
      return { ...item, topics: [...new Set([...item.topics, 'ai' as const])] };
    }) },
    { source: 'trump', load: async () => (await rss('https://www.trumpstruth.org/feed'))
      .map((entry) => toItem(entry, 'trump', 'official', 'Donald Trump, Truth Social', companies))
      .filter(isMarketPost) },
  ];
}
