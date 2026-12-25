// @vitest-environment node
import { parseFilings, parseResultsTimes } from './filings';
import { tidyPosts } from './posts';
import { rankStories } from './rank';
import { parseRss } from './rss';
import { idOf } from './sources';
import { planSummary, writeSummary } from './summarize';
import { isAboutMarket, namesCompany, topicsOf } from './topics';
import type { StoredNewsItem } from './types';

const rss = (items: string) => `\uFEFF<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${items}</channel></rss>`;

test('reads feeds with CDATA, entities and markup, and leaves out unusable items', () => {
  const entries = parseRss(rss(`
    <item><title><![CDATA[Rates &amp; chips]]></title><link><![CDATA[https://a.com/1]]></link>
      <description>&lt;p&gt;I&#x2019;m &lt;b&gt;here&lt;/b&gt;&lt;/p&gt;</description><pubDate>Thu, 24 Dec 2026 18:37:27 +0000</pubDate></item>
    <item><title>No date</title><link>https://a.com/2</link></item>
    <item><title>Bad link</title><link>javascript:alert(1)</link><pubDate>Thu, 24 Dec 2026 18:37:27 +0000</pubDate></item>`));
  expect(entries).toEqual([{ title: 'Rates & chips', link: 'https://a.com/1', description: 'I’m here', publishedAt: '2026-12-24T18:37:27.000Z' }]);
});

test('a feed with one item or none is read, and a web page is an error', () => {
  expect(parseRss(rss('<item><title>One</title><link>https://a.com/1</link><pubDate>Thu, 24 Dec 2026 10:00:00 GMT</pubDate></item>'))).toHaveLength(1);
  expect(parseRss(rss(''))).toEqual([]);
  expect(() => parseRss('<html><body>Access Denied</body></html>')).toThrow('not an RSS feed');
});

test('finds topics without mistaking ordinary words for them', () => {
  expect(topicsOf('Trump weighs new tariffs on China')).toEqual(['macro', 'policy']);
  expect(topicsOf('The Fed holds interest rates')).toEqual(['macro']);
  expect(topicsOf('OpenAI signs a data center deal')).toEqual(['ai']);
  expect(topicsOf('He was fed up and said again: award the prize')).toEqual([]);
});

test('recognises a company by its ticker or its name', () => {
  expect(namesCompany('Nvidia rises', 'NVDA', 'NVIDIA CORP')).toBe(true);
  expect(namesCompany('Buy NBIS now', 'NBIS', 'Nebius Group N.V.')).toBe(true);
  expect(namesCompany('Amazon opens a site', 'AMZN', 'AMAZON COM INC')).toBe(true);
  expect(namesCompany("Apple's new plan", 'NVDA', 'NVIDIA CORP')).toBe(false);
  expect(namesCompany('A plan for AI', 'AI', 'C3.ai, Inc.')).toBe(false);
  expect(namesCompany('Advanced ideas', 'AMD', 'ADVANCED MICRO DEVICES INC')).toBe(false);
});

test('filings get a readable title and link, and insider trades are left out', () => {
  const recent = {
    accessionNumber: ['0001-26-1', '0001-26-2', '0001-26-3', '0001-26-4'],
    acceptanceDateTime: ['2026-12-20T21:39:34.000Z', '2026-12-19T21:00:00.000Z', '2026-12-18T10:00:00.000Z', '2026-10-01T10:00:00.000Z'],
    form: ['8-K', '4', '10-Q/A', '10-K'], items: ['5.02,9.01', '', '', ''], primaryDocument: ['a.htm', 'b.xml', 'c.htm', 'd.htm'],
  };
  const items = parseFilings({ filings: { recent } }, { ticker: 'NVDA', cik: '0001045810', name: 'NVIDIA CORP' }, new Date('2026-12-10'));
  expect(items.map((item) => item.title)).toEqual([
    'NVIDIA: Executive or board change (8-K)', 'NVIDIA: Quarterly report (10-Q, amended)']);
  expect(items[0].url).toBe('https://www.sec.gov/Archives/edgar/data/1045810/0001261/a.htm');
});

test('results are the 8-K filings with item 2.02', () => {
  const recent = {
    accessionNumber: ['1', '2', '3', '4'], primaryDocument: ['a', 'b', 'c', 'd'],
    acceptanceDateTime: ['2026-11-18T21:20:00.000Z', '2026-11-18T21:25:00.000Z', '2026-09-01T10:00:00.000Z', '2026-08-26T20:20:00.000Z'],
    form: ['8-K', '10-Q', '8-K', '8-K'], items: ['2.02,9.01', '', '5.02', '2.02'],
  };
  expect(parseResultsTimes({ filings: { recent } })).toEqual(['2026-11-18T21:20:00.000Z', '2026-08-26T20:20:00.000Z']);
});

test('one article in two feeds has one id', () => {
  expect(idOf('https://www.fool.com/a/b/?source=x')).toBe(idOf('https://fool.com/a/b'));
});

const item = (over: Partial<StoredNewsItem>): StoredNewsItem => ({
  id: over.title ?? 'x', source: 'yahoo', kind: 'article', publisher: 'a.com', title: 'x', summary: '', url: 'https://a.com', topics: [],
  general: false, tickers: [{ ticker: 'NVDA', named: true }], publishedAt: '2026-12-24T12:00:00.000Z', firstSeenAt: '2026-12-24T13:00:00.000Z', ...over });
const now = new Date('2026-12-24T14:00:00Z');

test('joins articles about one story and keeps different stories apart', () => {
  const stories = rankStories([
    item({ title: 'Nvidia board removes chief executive Jensen Huang' }),
    item({ title: "Nvidia's board removes chief executive Huang", publisher: 'b.com' }),
    item({ title: 'Nvidia opens a chip plant in Texas' }),
  ], ['NVDA'], null, now);
  expect(stories.map((s) => s.others.length)).toEqual([1, 0]);
});

test('a filing has no advantage over the news of its day, and stock-picking columns come last', () => {
  const stories = rankStories([
    item({ title: 'Better AI stock: Nvidia vs. AMD' }), item({ title: 'Nvidia signs a supply deal' }),
    item({ title: 'NVIDIA CORP: Company report (8-K)', kind: 'filing' }),
    item({ title: 'NVIDIA CORP: Quarterly results (8-K)', kind: 'filing', publishedAt: '2026-12-22T12:00:00.000Z' }),
    item({ title: 'Senate debates export bill', general: true, tickers: [] }),
  ], ['NVDA'], null, now);
  expect(stories.map(({ title }) => title)).toEqual([
    'Nvidia signs a supply deal', 'Senate debates export bill', 'NVIDIA CORP: Company report (8-K)', 'NVIDIA CORP: Quarterly results (8-K)', 'Better AI stock: Nvidia vs. AMD']);
  expect(stories.map(({ weak }) => weak ?? false)).toEqual([false, false, false, false, true]);
});

test('of Trump\'s posts, those about the economy or a company are kept, without the addresses in them', () => {
  const post = (title: string, over: Partial<StoredNewsItem> = {}) => item({ title, source: 'trump', kind: 'official', general: true, tickers: [], ...over });
  const kept = tidyPosts([
    post('Witkoff, Kushner oversee Russia-Ukraine prisoner exchange:', { summary: 'Witkoff, Kushner oversee Russia-Ukraine prisoner exchange: https://abcnews.com/trade-deal/oil' }),
    post('We are about to win the war with Iran'), post('RT @someone Tariffs are great'),
    post('I have just signed a 100% Tariff on Coal Imports'),
    post('Gulf oil exports hit pre-war levels: https://news.com/oil', { summary: 'Gulf oil exports hit pre-war levels: https://news.com/oil' }),
    post('Tariffs work! PRESIDENT DJT This company pays', { summary: 'Tariffs work! PRESIDENT DJTThis company pays: https://news.com' }),
    post('Thank you Nebius!', { tickers: [{ ticker: 'NBIS', named: true }] }),
    item({ title: 'Read https://a.com/x' }),
  ]);
  expect(kept.map(({ title, summary }) => [title, summary])).toEqual([
    ['I have just signed a 100% Tariff on Coal Imports', ''], ['Gulf oil exports hit pre-war levels', ''], ['Tariffs work! PRESIDENT DJT This company pays', ''], ['Thank you Nebius!', ''], ['Read https://a.com/x', '']]);
});

test('new means seen since the previous visit, except older news of a company starred since', () => {
  const since = '2026-12-24T12:30:00.000Z';
  const [a, b, c] = ['arrived late', 'already seen', 'old, just starred'].map((title) => title);
  const stories = rankStories([
    item({ title: a }), item({ title: b, firstSeenAt: '2026-12-24T12:10:00.000Z' }), item({ title: c, publishedAt: '2026-12-20T12:00:00.000Z' }),
  ], ['NVDA'], since, now);
  expect(stories.filter((s) => s.isNew).map((s) => s.title)).toEqual([a]);
  expect(rankStories([item({})], ['NVDA'], null, now)[0].isNew).toBe(false);
});

test('advice, crypto sites and automatic articles come after all real news, however new they are', () => {
  const old = { publishedAt: '2026-12-19T12:00:00.000Z' };
  const weak = [
    { title: '4 Stocks With Over 50% Upside to Buy Before 2027' }, { title: '5 Stocks Jim Cramer Has Warned Are Too Expensive' },
    { title: 'Nvidia (NVDA) Outperforms Broader Market: What You Need to Know' }, { title: "Nvidia Laps the Stock Market: Here's Why" },
    { title: 'Nvidia (NVDA) Stock May Trade Below Fair Value' }, { title: '1 "Magnificent Seven" Stock to Buy Ahead of 2027, and 1 to Sell' },
    { title: 'Nvidia Stock And 2 Picks For Growth' }, { title: '8 Best Long-Term Stocks Billionaires Hold' }, { title: 'Top AI Stocks for 2027' }, { title: 'Why Microsoft (MSFT) Outpaced the Stock Market Today' }, { title: 'Bull of the Day: Marvell Technology (MRVL)' },
    { title: 'Why Alphabet Ranked Seventh', summary: 'Our ranking of the 8 Best Long-Term Stocks To Buy According to a fund put Alphabet in seventh place.' }, { title: 'Nvidia Stock Is a Buy for the Billions It Makes' }, { title: 'How Tariffs Will Impact Nvidia (NVDA) Investors' },
    { title: 'Bitcoin rally lifts Nvidia', publisher: 'cryptoprowl.com' }, { title: 'Nvidia miners gain', publisher: 'beincrypto.com' },
    { title: 'Nvidia a year on', publisher: 'SeekingAlpha' }, { title: 'Nvidia at a glance', publisher: 'The Motley Fool' },
  ];
  const real = [item({ title: 'Nvidia signs a supply deal', ...old }), item({ title: 'Senate debates export bill', ...old, general: true, tickers: [] })];
  const titles = rankStories([...weak.map(item), ...real], ['NVDA'], null, now).map((story) => story.title);
  expect(new Set(titles.slice(0, 2))).toEqual(new Set(real.map(({ title }) => title)));
});

test.each(['S&P Cuts Nvidia’s Credit Rating Over Its Leadership', 'Regulator approves a stock split', 'Cathie Wood’s ARK Buys Archer Aviation Again', 'Bitcoin tops a record as the Fed holds rates', 'S&P 500 Falls as Stocks Slide on Tariffs', 'VIX Falls to 14 as Stocks Rise', 'S&P 500 stocks end the year higher'])('%s is news', (title) => {
  const [first] = rankStories([item({ title: 'Better AI stock: Nvidia vs. AMD' }), item({ title, publishedAt: '2026-12-20T12:00:00.000Z' })], ['NVDA'], null, now);
  expect(first.title).toBe(title);
});

test.each([
  ['U.S. Stocks Climb as Santa Rally Window Opens', true], ['Update: US Equity Indexes Jump as Big-Tech Software Helps', true],
  ['Treasury, European Bond Yields Climb After U.S. PCE Data', true], ["VIX Today: What Wall Street's Fear Gauge Is Telling Investors", true],
  ['Nvidia (NASDAQ: NVDA) Signs a Supply Deal', false], ['Nvidia opens a chip plant in Texas', false], ['5 Dividend Stocks for 2027', false],
])('%s: about the whole market is %s', (title, expected) => {
  expect(isAboutMarket(title)).toBe(expected);
});

test("the summary of 'all' gets the market first, however many company stories rank above it", () => {
  const companies = Array.from({ length: 20 }, (_, i) => item({ title: `Nvidia thing${i} word${i} topic${i}` }));
  const market = item({ title: 'Stocks Rise After Trade Truce', general: true, tickers: [], publishedAt: '2026-12-23T20:00:00.000Z' });
  const old = item({ title: 'Stocks Fall on Tariff Fears', general: true, tickers: [], publishedAt: '2026-12-18T20:00:00.000Z' });
  const rates = item({ title: 'Senate debates export bill', general: true, tickers: [], topics: ['policy'], publishedAt: '2026-12-21T20:00:00.000Z' });
  const { stories, categories } = planSummary(rankStories([...companies, market, old, rates], ['NVDA'], null, now), now);
  const titles = categories.all!.map((number) => stories[number - 1].title);
  expect(titles.slice(0, 3)).toEqual([market.title, rates.title, old.title]);
  expect(titles).toHaveLength(15);
  expect(categories.stocks).toHaveLength(15);
});

test("in 'all' a point about one company never opens the summary, and at most one is kept", async () => {
  const ranked = rankStories([
    item({ title: 'Nvidia signs a supply deal', url: 'https://a.com/1' }), item({ title: 'Nvidia opens a chip plant', url: 'https://a.com/2' }),
    item({ title: 'Stocks Rise After Trade Truce', url: 'https://a.com/3', general: true, tickers: [] }),
  ], ['NVDA'], null, now);
  const plan = planSummary(ranked, now);
  const numberOf = (title: string) => plan.stories.findIndex((story) => story.title === title) + 1;
  const points = ['Nvidia signs a supply deal', 'Nvidia opens a chip plant', 'Stocks Rise After Trade Truce'].map((text) => ({ text, stories: [numberOf(text)] }));
  const summary = await writeSummary(plan, 'en', async () => ({ all: points, stocks: points.slice(0, 2) }));
  expect(summary.all!.map(({ text }) => text)).toEqual(['Stocks Rise After Trade Truce', 'Nvidia signs a supply deal']);
  expect(summary.stocks).toHaveLength(2);
});

test("a point that calls the VIX Fear & Greed is dropped, unless its story is about that index", async () => {
  const ranked = rankStories([
    item({ title: 'VIX Falls to 14 as Stocks Rise', url: 'https://a.com/1', general: true, tickers: [] }),
    item({ title: 'CNN Fear & Greed index climbs to 54 on Wall Street', url: 'https://a.com/2', general: true, tickers: [] }),
  ], [], null, now);
  const plan = planSummary(ranked, now);
  const vix = plan.stories.findIndex(({ title }) => title.startsWith('VIX')) + 1;
  const points = [{ text: 'Fear & Greed is at 14', stories: [vix] }, { text: 'מדד הפחד והחמדנות ב-14', stories: [vix] }, { text: 'The VIX is at 14', stories: [vix] }, { text: 'Fear and Greed is at 54', stories: [3 - vix] }];
  expect((await writeSummary(plan, 'en', async () => ({ all: points }))).all!.map(({ text }) => text)).toEqual(['The VIX is at 14', 'Fear and Greed is at 54']);
});

test('of two equal articles about one story, the one that may be translated leads', () => {
  const [story] = rankStories([item({ id: 'f', source: 'finnhub', title: 'Nvidia signs a supply deal' }), item({ id: 'y', title: 'Nvidia signs a supply deal' })], ['NVDA'], null, now);
  expect(story.id).toBe('y');
});
