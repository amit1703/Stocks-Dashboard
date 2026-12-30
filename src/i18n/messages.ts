import type { AiPart } from '@/src/ai/spending';
import { FUNDS } from '@/src/buyers/funds';
import type { Move, Role, Verdict } from '@/src/buyers/types';
import { formatValue } from '@/src/contract/format';
import type { NewsSourceId } from '@/src/news/types';
import type { PointFlag } from '@/src/contract/types';
import { FAIR_MARGIN, GOOD_MARGIN, type Check, type CheckResult, type Concern, type Obstacle, type Strength } from '@/src/strength/strength';
import type { ShortTerm, VolumeState, YearPlace } from '@/src/technical/outlook';
import type { SetupEvent, SetupGroup } from '@/src/technical/setups';
import { STRONG_VOLUME, type CandleSourceId, type Channel, type Level, type Timeframe, type TrendLine, type TrendState } from '@/src/technical/types';
import type { Piece } from '@/src/ui/shell/type';
import type { KeyLineRole } from '@/src/ui/technical/chartModel';
import type { OverlaySwitch } from '@/src/ui/technical/overlays';
import type { AddError, Mood } from '@/src/voices/types';
import { isolate, isolateLatin, settingLine } from './bidi';
import { periodLabel } from './labels';
import type { Lang } from './lang';

/** The nearest support or resistance, or the high or low of the year where there is none. */
interface NextPrice { price: number; pctAway: number; isYearExtreme: boolean; }

/** Facts as one sentence. `and` stands before the last one, with its spaces: in Hebrew it is part of the next word. */
function sentence(facts: string[], and: string, capital = true): string {
  const text = facts.length > 1 ? `${facts.slice(0, -1).join(', ')}${and}${facts.at(-1)}` : facts.join('');
  return `${capital ? text.charAt(0).toUpperCase() + text.slice(1) : text}.`;
}

/** Trading days in words, as months where there are at least two. They are counted over a year at most. */
function months(sessions: number): string {
  const count = Math.round(sessions / 21);
  return count >= 12 ? 'a year' : count >= 2 ? `${count} months` : `${sessions} trading days`;
}

function monthsInHebrew(sessions: number): string {
  const count = Math.round(sessions / 21);
  return count >= 12 ? 'שנה' : count > 2 ? `${count} חודשים` : count === 2 ? 'חודשיים' : `${sessions} ימי מסחר`;
}

/** How far the price is from something, in words. Under a twentieth of a percent it would read as 0.0%. */
const apart = (pct: number, above: string, below: string, at: string): string =>
  (Math.abs(pct) < 0.05 ? at : `${isolate(`${Math.abs(pct).toFixed(1)}%`)} ${pct > 0 ? above : below}`);

/** What a verdict on the trades of insiders is about. dollars: null where a report has no price. */
interface VerdictFacts { people: number; dollars: string | null; part: string | null; planned: boolean }

/** About 10 agorot for the summary of one video, with a paid key. */
const shekels = (videos: number): string => (videos < 10 ? `בערך ${videos * 10} אגורות` : `בערך ${isolate(String(videos < 100 ? videos / 10 : Math.round(videos / 10)))} ש"ח`);

/** The text of the interface. Explanations are in content/, and sentences about the figures in src/explain/phrases.ts. */
const en = {
  appName: 'Stocks dashboard',
  appDescription: 'The reports, charts and news of US-listed companies, explained in plain English.',
  aiCost: {
    title: 'AI costs',
    spent: (spent: number, limit: number) => `About ₪${spent.toFixed(2)} of ₪${limit}`,
    thisMonth: 'What the AI cost this month, and the limit where it stops.',
    reached: (hasRest: boolean) => `${hasRest ? 'What is left of the limit is not enough for the next piece of work.' : 'The limit was reached.'} Nothing new is sent to the AI, and everything that was saved stays. A higher limit resumes the work at once, and the count starts again at the beginning of next month.`,
    limit: 'Monthly limit, in shekels',
    limitHint: 'At this amount the dashboard stops sending work to the AI until the next month. 0 turns the AI off.',
    save: 'Save',
    saved: 'Saved',
    notSaved: 'The limit could not be saved. Try again.',
    failed: 'The costs could not be loaded. Reload the page.',
    onWhat: 'On what',
    parts: { videos: 'Investors’ videos', summary: 'News summary', headlines: 'Hebrew headlines', review: 'Summaries of reports', opinion: 'Notes on charts' } as Record<AiPart, string>,
    amount: (spent: number) => (spent < 0.01 ? 'less than ₪0.01' : `₪${spent.toFixed(2)}`),
    estimate: (rate: number) => `This is an estimate, by Google’s paid prices of December 2026, at ₪${rate} to the dollar and without VAT. What counts is the bill from Google.`,
    since: (date: string) => `The count started on ${date}. What was spent before that is not included.`,
    unpriced: (model: string) => `The price of ${model} is not known here, so the most expensive price is counted.`,
    toLimit: 'Change the limit',
  },
  glossary: 'Glossary',
  glossaryShort: 'Glossary',   // in the top bar
  glossaryMarket: 'The market and opinions',
  glossaryEmpty: 'The glossary is being written.',
  inEnglish: 'In English:',

  search: 'Search ticker or company',
  searchOpen: 'Search',
  companies: 'Companies',
  searching: 'Searching…',
  noCompanyFound: 'No company found',
  searchNeedsSetup: 'Set SEC_CONTACT in .env.local, then restart the site',
  searchFailed: 'Search is not available right now',

  // The home page: a few lines of every other screen.
  home: {
    menu: 'Home',
    greetings: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' },
    movers: (today: boolean): string => (today ? 'Your watchlist today' : 'Your watchlist'),
    moversMore: 'Watchlist',
    noMovers: 'No prices yet for the companies in your watchlist.',
    reports: 'Next reports',
    inDays: (days: number) => (days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`),
    around: (date: string) => `around ${date}`,
    investors: 'Investors',
    investorsMore: 'All opinions',
    agree: 'They agree',
    disagree: 'They differ',
    byAi: 'Summarized by AI from their videos.',
    setups: 'Charts that stand out',
    setupsMore: 'All charts',
    noSetups: 'No chart of your watchlist or of the strong companies stands out right now.',
    news: 'Latest headlines',
    noNews: 'No headlines from the last 7 days.',
  },

  watchlist: 'Watchlist',
  watchlistShort: 'Watchlist',   // under an icon, in the bar of a phone
  watchlistEmpty: 'Your watchlist is empty. Search for a company to add it.',
  watchlistFailed: 'Could not load your watchlist. Reload the page to try again.',
  watchlistAdd: (ticker: string) => `Add ${ticker} to watchlist`,
  watchlistRemove: (ticker: string) => `Remove ${ticker} from watchlist`,
  watchlistRemoveFailed: (ticker: string) => `Could not remove ${ticker}. Try again.`,
  watchlistUpdateFailed: 'Could not update the watchlist. Try again.',
  addToWatchlist: 'Add to watchlist',
  inWatchlist: 'In watchlist',
  loading: 'Loading…',
  watchlistPrices: (date: string) => `Prices from ${date}.`,
  watchlistUpdating: 'Updating prices…',
  watchlistPricesFailed: 'The prices could not be updated.',
  priceTrend: 'Price over the last three months',
  priceFrom: (date: string) => `from ${date}`,
  nextReport: (date: string, estimated: boolean) => `Next report ${estimated ? 'around ' : ''}${date}`,
  sortBy: 'Sort by',
  sorts: { mine: 'My order', change: 'Daily change', report: 'Next report' },
  changeOrder: 'Change order',
  orderDone: 'Done',
  moveUp: (ticker: string) => `Move ${ticker} up`,
  moveDown: (ticker: string) => `Move ${ticker} down`,
  orderFailed: 'The order was not saved. Try again.',

  priceAsOf: (date: string) => `Price as of ${date}`,
  priceMissing: 'Price not available',
  chartGroups: 'Chart groups',
  groups: {
    growth: 'Growth', profitability: 'Profitability', cash: 'Cash and investment',
    balance: 'Balance sheet and shares', price: 'Price against results',
  },
  moreCharts: (names: string[]) => (names.length === 1 ? `1 more chart: ${names[0]}` : `${names.length} more charts: ${names.join(', ')}`),
  fewerCharts: 'Show fewer charts',
  resultsOf: (period: string) => `Results of ${period}`,
  market: { title: 'At the current price', cap: 'Market cap', range52w: '52-week range' },
  changeToday: 'Daily change',
  companyNews: { title: 'Latest news', loading: 'Loading headlines…', none: 'No news about this company from the last few weeks.', failed: 'The headlines could not be loaded.', translated: 'Headlines translated by AI.' },
  // The fixed rules of src/strength/strength.ts, for one stock.
  checks: {
    title: 'Checks of the latest reports',
    passed: (count: number, all: number) => `Passes ${count} of ${all}`,
    names: { growth: 'Growth', margin: 'Profitability', cashFlow: 'Cash flow', debt: 'Debt' } satisfies Record<Check, string>,
    results: { passed: 'Passes', failed: 'Does not pass', missing: 'Not checked', notApplicable: 'Not relevant' } satisfies Record<CheckResult, string>,
    outdated: 'The latest figures available are too old for the checks.',
    /** Why a check ended as it did. */
    reason: (check: Check, { checks, growth, margin, freeCashFlow, netCash }: Strength): string => {
      const result = checks[check];
      if (result === 'notApplicable') return 'This figure does not describe a financial company well.';
      switch (check) {
        case 'growth':
          if (result === 'missing') return 'There is no figure for revenue growth.';
          return result === 'passed' ? 'Revenue grew at least 10% in a year.' : growth! < 0 ? 'Revenue fell from a year ago.' : 'Revenue grew less than 10% in a year.';
        case 'margin': {
          if (result === 'missing') return 'There is no figure for profit over twelve months.';
          const profit = margin.metric === 'operatingMargin' ? 'Operating profit' : 'Net profit';
          if (margin.value! < 0) return 'The company lost money over twelve months.';
          if (margin.value! < FAIR_MARGIN) return `${profit} is less than 10% of revenue.`;
          if (margin.value! >= GOOD_MARGIN) return `${profit} is at least 20% of revenue.`;
          return `${profit} is between 10% and 20% of revenue, ${result === 'passed' ? 'and improving' : 'without clear improvement'}.`;
        }
        case 'cashFlow':
          if (result === 'missing') return 'There is no figure for free cash flow over twelve months.';
          return result === 'passed' ? 'Free cash flow was positive over twelve months.' : 'Free cash flow was not positive over twelve months.';
        case 'debt':
          if (result === 'missing') return freeCashFlow !== null && netCash !== null ? 'There is no positive free cash flow to measure the debt against.' : 'A figure needed to check the debt is missing.';
          if (netCash === null) return 'No debt was found in the reports.';
          if (netCash >= 0) return 'The company has at least as much cash as debt.';
          return `Three years of free cash flow would ${result === 'passed' ? '' : 'not '}repay the debt that cash does not cover.`;
      }
    },
  },
  review: {
    title: 'AI summary',
    intro: 'An AI reads the figures on this page and what the company said about its latest results, and tells in plain words what they show, what changed and what the company expects. It sees no news and no share price.',
    ask: 'Summarize the reports with AI',
    asking: 'Reading the reports…',
    watchFor: 'What to check in the next report',
    latestReport: 'What happened in the latest report',
    revenue: 'Revenue', eps: 'EPS, as analysts count it', expected: 'expected',
    verdict: { above: 'above expectations', below: 'below expectations', same: 'as expected' },
    nextQuarter: 'Revenue that analysts expect next quarter:',
    release: (date: string) => `The company's release, ${date}`,
    withCall: '· also from the call with investors',
    more: 'More details',
    keyFigures: 'Figures that the company puts forward',
    before: 'Before:',
    analysis: 'Analysis of the company',
    parts: { outlook: 'What it expects', business: 'What drove the results', management: 'What the management stressed', concerns: 'Weak points' },
    askReport: 'Add what the company said in its report',
    writtenBy: (model: string, period: string, time: string) => `Written by ${model} from the results of ${period}, ${time}. Not advice. It stays until there are new results.`,
    noKey: 'Add GEMINI_API_KEY to .env.local to get a summary.',
    failed: 'The summary could not be loaded. Try again.',
  },
  period: 'Period',
  range: 'Range',
  views: { quarterly: 'Quarterly', annual: 'Annual' },
  ranges: { 20: '5Y', 12: '3Y', 4: '1Y' },
  changes: { qoq: 'QoQ', yoy: 'YoY' },
  points: 'pp',
  flags: {
    derived: 'Calculated from year-to-date figures',
    splitAdjusted: 'Adjusted for stock split',
    possibleSplit: 'Possible unadjusted stock split',
  } satisfies Record<PointFlag, string>,
  source: (name: string) => `Source: ${name}`,
  notAvailable: 'Not available for this company.',
  noDataInRange: 'No data in this range.',
  notReported: 'Not reported by this company',
  valuationBasis: (price: string) => `Trailing twelve months at ${price}`,
  allFigures: 'All figures',

  learnMore: 'Learn more',
  learnMoreAbout: (title: string) => `Learn more about ${title}`,
  forThisKind: 'For this kind of company',
  backTo: (ticker: string) => `Back to ${ticker}`,
  keyFigures: 'Key figures',
  stats: {
    latest: 'Latest', yearEarlier: 'A year earlier', previousYear: 'The previous year',
    highest: 'Highest in this range', lowest: 'Lowest in this range', lastFour: 'Last four quarters together',
  },
  fullExplanation: 'The full explanation',
  eachOnItsOwn: 'Each measure on its own',
  termsOnPage: 'Terms on this page',
  otherCharts: 'Other charts',
  previous: 'Previous',
  next: 'Next',

  news: 'News',
  newsAll: 'All news',
  marketTitle: 'The US market',
  marketIndexes: { sp500: 'S&P 500', nasdaq: 'Nasdaq' },
  marketFailed: 'The state of the market is not available right now.',
  mood: {
    title: 'The mood of the market',
    vix: 'Expected volatility (VIX)',
    /** share: of the days of the last year on which the index closed lower, 0 to 1. */
    vixAgainstYear: (share: number) => (share >= 0.5 ? `Higher than on ${Math.round(share * 100)}% of days in the past year` : `Lower than on ${Math.round((1 - share) * 100)}% of days in the past year`),
    vixMeaning: 'The VIX shows how large the moves are that options traders expect in the S&P 500. It rises when they are afraid.',
    elsewhere: 'Other measures, with their numbers on their own sites:',
    fearGreed: 'Fear & Greed on CNN',
    aaii: 'Weekly investor survey by AAII',
  },
  /** The largest words of the news screen when there is no summary. isNew: counted since the last visit, and otherwise all that is shown. */
  newsCount: (count: number, isNew: boolean): string => (isNew
    ? count === 0 ? 'Nothing new since your last visit.' : count === 1 ? '1 new headline since your last visit.' : `${count} new headlines since your last visit.`
    : count === 1 ? '1 headline from the last 7 days.' : `${count} headlines from the last 7 days.`),
  newsUpdated: (time: string) => `Updated ${time}`,
  updating: 'Updating…',
  refresh: 'Refresh',
  newsAbout: 'Show news about',
  newsFilters: { all: 'All', stocks: 'My stocks', macro: 'Macro', ai: 'AI' },
  newsSummary: 'Summary',
  newsSummaryMade: (time: string) => `Written by AI from headlines and short descriptions, ${time}. Check the source before relying on it.`,
  newsSummaryWorking: 'Writing a summary…',
  newsTranslating: 'Translating headlines…',
  newsUntranslated: { waiting: 'Waiting for its translation…', english: 'Shown as published' },
  newsSummaryFailed: 'The AI summary could not be written.',
  newsSummaryOld: 'The AI summary could not be updated, so this is the previous one.',
  newsTranslateFailed: 'Some headlines are still in English, because their translation failed.',
  newsAiBroken: 'The AI summary and the translation could not be loaded.',
  newsTryAgain: 'Try again',
  newsTranslated: 'Headlines translated by AI.',
  newsShowOriginal: 'Show the original',
  newsShowTranslation: 'Show the translation',
  newsFailed: 'The news could not be updated. Try again.',
  newsEmpty: 'No news here from the last 7 days.',
  newsNew: 'New since your last visit',
  newsEarlier: 'Earlier',
  newsLatest: 'Latest',
  newsFilings: 'Older company filings',
  newsAlsoIn: (count: number) => `Also in ${count} more`,
  showFewer: 'Show fewer',
  showMore: (count: number) => `Show ${count} more`,
  newsSources: {
    sec: 'SEC filings', finnhub: 'Finnhub', yahoo: 'Yahoo Finance', fed: 'Federal Reserve',
    nvidia: 'Nvidia newsroom', trump: "Trump's posts", marketwatch: 'MarketWatch', wsj: 'The Wall Street Journal',
  } satisfies Record<NewsSourceId, string>,

  voices: {
    menu: 'Investors',
    title: 'Investors',
    intro: (days: number) => `What the investors you follow said in their YouTube videos of the last ${days} days. These are their opinions, not facts and not advice.`,
    failed: 'This could not be loaded. Try again.',
    checked: (time: string) => `Checked ${time}`,
    checkNow: 'Check now',
    checking: 'Checking…',
    working: (waiting: number) => (waiting === 0 ? 'Looking for new videos…' : waiting === 1 ? 'Summarizing. 1 video is waiting.' : `Summarizing. ${waiting} videos are waiting.`),
    workingNote: 'Each video takes a minute or two. You can leave this page, and the work goes on while the site runs.',
    waiting: (count: number) => (count === 1 ? '1 video is waiting for its summary.' : `${count} videos are waiting for their summary.`),
    empty: 'Nothing was summarized yet.',
    moods: { bullish: 'Bullish', bearish: 'Bearish', mixed: 'Mixed', none: 'Did not say' } satisfies Record<Mood, string>,
    onMarket: 'On the market',
    together: 'The general picture',
    madeAt: (time: string) => `Written ${time}`,
    latest: {
      title: 'Latest videos',
      unseen: (count: number) => (count === 0 ? 'You have seen all of these.' : count === 1 ? '1 video you have not seen.' : `${count} videos you have not seen.`),
      checked: (time: string) => `The channels were last checked: ${time}.`,
      waiting: 'Waiting for its summary.',
      failed: 'The summary did not work. It will be tried again.',
      nothing: 'No opinions were noted in this video.',
      markSeen: 'Mark as seen',
      seen: 'Seen',
      seenOf: (title: string) => `Seen: ${title}`,
      more: (count: number) => (count === 1 ? 'Show 1 more video' : `Show ${count} more videos`),
      fewer: 'Show fewer',
    },
    agree: 'Where they agree',
    disagree: 'Where they differ',
    noAgree: 'No clear agreement in these videos.',
    noDisagree: 'No clear difference in these videos.',
    whoThinksWhat: 'Who thinks what',
    tableHint: 'Press a stock for the reasons and the videos.',
    wholeMarket: 'The whole market',
    toStock: (ticker: string) => `To the page of ${ticker}`,
    each: 'Each one on their own',
    macro: 'The economy and the market',
    companies: 'Companies and industries',
    stocksOf: 'Stocks discussed',
    noOutlook: 'No outlook was found in the recent videos.',
    videos: (count: number) => (count === 1 ? '1 video' : `${count} videos`),
    noVideos: 'No videos in these days.',
    notRead: 'not summarized yet',
    kept: 'added by you',
    removeVideo: 'Remove video',
    removeVideoOf: (title: string) => `Remove video: ${title}`,
    videoRemoved: (title: string) => `"${title}" was removed and no longer counts. To have it analyzed again, add its link.`,
    follow: (name: string) => `Follow ${name}`,
    following: 'Following',
    followAnyway: 'Follow anyway',
    notFollowing: 'Not following',
    followNote: 'With the switch off nothing new is summarized, and what was already said stays. Switching it on summarizes the last 10 days. After 30 days a video no longer counts, and after 90 it is deleted, unless you added it yourself.',
    removePerson: 'Remove investor',
    personRemoved: (channel: string) => `${channel} was removed from the list.`,
    undo: 'Undo',
    nobody: 'Nobody is in the list. Add a YouTuber with the button at the top of the page.',
    // A pasted link. The costs are by the prices of December 2026: about 3 cents for a video of 20 to 30 minutes.
    add: {
      open: { person: 'Add a YouTuber', video: 'Add a video' },
      label: { person: 'Link to a YouTube channel', video: 'Link to a YouTube video' },
      hint: {
        person: 'New videos of the channel will be summarized on their own. A link to one of its videos works too.',
        video: 'For one video that matters, however old. It stays here until you remove it. Someone who is not in your list is added without being followed.',
      },
      example: { person: 'https://www.youtube.com/@…', video: 'https://www.youtube.com/watch?v=…' },
      submit: 'Add',
      busy: 'Checking…',
      close: 'Close',
      sure: 'Add it anyway',
      personAdded: (channel: string, waiting: number, monthly: number | null) => `You now follow ${channel}. ${
        waiting === 0 ? 'There is nothing new to summarize right now.' : waiting === 1 ? '1 recent video is being summarized.' : `${waiting} recent videos are being summarized.`}${
        monthly === null ? '' : ` The channel publishes about ${monthly === 1 ? '1 video' : `${monthly} videos`} a month, which costs about $${(monthly * 0.03).toFixed(2)}.`}`,
      videoAdded: (channel: string, waiting: boolean, isNew: boolean) => `The video was added to ${channel}${waiting ? ' and is being summarized. It takes a minute or two' : ''}.${isNew ? ` ${channel} is now in your list, without being followed.` : ''}`,
      problems: {
        no_link: () => 'This is not a link to a channel or a video. In YouTube, open it and copy the address at the top of the browser, or press Share and copy the link.',
        other_site: () => 'Only YouTube works for now.',
        playlist: () => 'This is a link to a playlist. Open the channel or one video in it, and copy that link.',
        channel_link: () => 'This is a link to a channel and not to a video. To follow it, use "Add a YouTuber".',
        not_found: () => 'YouTube has no such page, or it is private. Check that the whole link was copied.',
        no_videos: (channel: string) => `No regular videos were found for ${channel}. Channels with only live streams or Shorts cannot be followed yet.`,
        unavailable: () => 'YouTube did not answer as expected. Try again in a moment.',
        already: (channel: string) => `This is already in your list: ${channel}.`,
        many_videos: (channel: string, monthly: number) => `${channel} publishes about ${monthly} videos a month. Summarizing all of them costs about $${(monthly * 0.03).toFixed(2)} a month.`,
        sample: () => 'Nothing can be added to the sample data.',
      } satisfies Record<AddError, (channel: string, monthly: number) => string> as Record<AddError, (channel: string, monthly: number) => string>,
    },
    onYouTube: (channel: string) => `${channel} on YouTube`,
    watch: (person: string, title: string) => `Watch ${person}: ${title}`,
    onStock: {
      menu: 'News and investors',
      title: 'What the investors you follow think',
      none: 'None of them spoke about this stock in the last 90 days.',
      notNow: 'No opinion from the last 30 days.',
      earlier: (count: number) => (count === 1 ? 'What was said before' : `What was said before, in ${count} videos`),
      madeBy: 'Their opinions, summarized by AI from their videos. Not advice.',
      more: 'More from them',
    },
    madeBy: 'Written by AI that watched the videos. It can misunderstand, or mix up who said what, so open the video before relying on it.',
  },

  buyers: {
    menu: 'Buyers',
    short: 'Buyers',
    title: 'Who is buying and selling',
    intro: 'What people did with real money, from their own reports to the SEC. A trade is a fact. Why it was made is mostly a guess, so each one stands here with what it may mean and what it does not.',
    show: 'What to show',
    parts: { insiders: 'Company insiders', funds: 'Big funds' },
    more: 'How to read this, in full',
    failed: 'This could not be loaded.',
    noContact: 'The SEC answers only when SEC_CONTACT is set in .env.local.',
    tryAgain: 'Try again',
    noWatchlist: 'Your watchlist is empty. This part is about the companies in it.',
    toWatchlist: 'To the watchlist',
    source: 'The report at the SEC',
    toStock: (ticker: string) => `To the page of ${ticker}`,
    insiders: {
      about: 'Managers and directors of the companies in your watchlist, in the last six months.',
      loading: (done: number, all: number) => `Reading the reports: ${done} of ${all} companies. The first time takes a minute or two.`,
      standsOut: 'Stands out',
      nothing: 'Nothing stands out in your watchlist now. That is the usual state.',
      routine: 'Routine or quiet',
      routineNote: 'Press a company for the trades themselves.',
      roles: { ceo: 'Chief executive', cfo: 'Finance chief', officer: 'Senior manager', director: 'Director', holder: 'Large shareholder' } satisfies Record<Role, string> as Record<Role, string>,
      facts: {
        severalBought: ({ people, dollars }) => `${people} managers or directors bought shares${dollars ? `, for ${dollars} together` : ''}, at least two of them within a month.`,
        oneBought: ({ dollars, planned }) => `One manager or director bought shares${dollars ? ` for ${dollars}` : ''}${planned ? ', by a plan that was set in advance' : ''}.`,
        largeSale: ({ people, dollars, part }) => `${people === 1 ? 'One manager or director' : `${people} managers or directors`} sold ${part ? `${part} of the holding` : 'much of what they held'}${dollars ? `, for ${dollars}` : ''}. It was not marked as planned in advance.`,
        planned: ({ people, dollars }) => `${people === 1 ? 'One person' : `${people} people`} sold${dollars ? ` for ${dollars}` : ''}, all of it planned in advance.`,
        mixedSales: ({ people, dollars }) => `${people === 1 ? 'One person' : `${people} people`} sold${dollars ? ` for ${dollars}` : ''}, part of it planned in advance, and nobody a large part.`,
        smallSales: ({ people, dollars }) => `${people === 1 ? 'One person' : `${people} people`} sold a small part of what they held${dollars ? `, for ${dollars}` : ''}.`,
        smallBuys: () => 'Only very small purchases.',
        holder: () => 'Only a large shareholder traded, who does not manage the company.',
        pay: () => 'Only shares that were received as pay, or that went to pay the tax on them.',
        quiet: () => 'Nothing was reported.',
        none: () => 'The SEC has no such reports about this company. Until 2026 foreign companies did not have to file them.',
      } satisfies Record<Verdict, (about: VerdictFacts) => string> as Record<Verdict, (about: VerdictFacts) => string>,
      meaning: {
        severalBought: 'This is rare. People sell for many reasons, but they buy mainly when they think the price is low. They can still be wrong, or early.',
        oneBought: 'Worth a look, because it is their own money. One person is thin evidence.',
        largeSale: 'Worth noticing, but it is not a verdict on the company. People also sell to pay tax, to buy a home or to spread their risk.',
      } satisfies Partial<Record<Verdict, string>> as Partial<Record<Verdict, string>>,
      alsoSold: (people: number) => (people === 1 ? 'In the same months one manager or director sold.' : `In the same months ${people} of the managers and directors sold.`),
      bought: (dollars: string | null, shares: string) => `bought ${dollars ? `for ${dollars}` : `${shares} shares`}`,
      sold: (dollars: string | null, shares: string) => `sold ${dollars ? `for ${dollars}` : `${shares} shares`}`,
      part: (percent: string) => `${percent} of the holding`,
      days: (days: number, from: string, to: string) => (days === 1 ? from : `${days} days, ${from} to ${to}`),
      planned: 'planned in advance',
      onlyLatest: (read: number, reports: number) => `By ${read} of the ${reports} reports, the latest first.`,
      failedFor: (tickers: string) => `The reports of ${tickers} could not be loaded.`,
    },
    funds: {
      about: (quarter: string, filed: string) => `What ${FUNDS.length} well-known funds held on ${quarter}, against the quarter before. The reports came until ${filed}, so some of this may have changed since.`,
      loading: (done: number, all: number) => `Reading the reports: ${done} of ${all} funds.`,
      watched: 'In your watchlist',
      watchedNote: 'Press a stock to see what each fund did.',
      notHeld: (tickers: string) => `None of the funds reported shares of ${tickers}.`,
      noneHeld: 'None of the funds reported shares of a company in your watchlist.',
      tally: (up: number, down: number, same: number) =>
        `${[up && `${up} bought`, down && `${down} sold`, same && `${same} did not change`].filter(Boolean).join(', ')}.`,
      heaviest: (fund: string, percent: string) => `It weighs most in ${fund}: ${percent} of its shares.`,
      each: 'Each fund',
      size: (count: number, total: string) => `${count} companies, ${total} in all`,
      largest: 'Largest holdings',
      changes: 'Main changes in the quarter',
      noChanges: 'No large changes.',
      noBefore: 'There is no earlier report to compare with.',
      onDay: (quarter: string, filed: string) => `Held on ${quarter}, reported on ${filed}.`,
      elsewhere: (quarter: string) => `Since ${quarter} another company reports for this fund, so this is its last report of its own.`,
      weight: (percent: string) => `${percent} of the fund`,
      weightBefore: (percent: string) => `was ${percent} of the fund`,
      options: 'also has options on it',
      move: (move: Move, change: number | null) => {
        const percent = `${Math.round(Math.abs(change ?? 0) * 100)}%`;
        if (move === 'added') return change! >= 2 ? `holds ${Math.round(change! + 1)} times as many` : `added ${percent}`;
        if (move === 'reduced') return change! <= -0.9 ? 'sold almost all' : `reduced by ${percent}`;
        return { new: 'new', sold: 'sold all', same: 'no change' }[move];
      },
      failedFor: (names: string) => `The reports of ${names} could not be loaded.`,
    },
    read: {
      title: 'How to read this',
      insiders: [
        'A purchase says more than a sale. There are many reasons to sell, and only one common reason to buy.',
        'A sale that was planned in advance was decided months ago, so it says nothing about today.',
        'Managers receive much of their pay in shares. Selling some of them every quarter is ordinary.',
        'Insiders are often early or wrong. This is one more thing to check, and not a reason to act.',
      ],
      funds: [
        'The picture is old: it shows the last day of the quarter, and is published up to 45 days later.',
        'It has only stocks listed in the US. Cash, bonds, foreign stocks and bets on a fall are not in it.',
        'A large part of the fund says more than a purchase that is a tenth of a percent of it.',
        'The fund does not say why it bought, or when it will sell. Copying it means copying half a decision.',
      ],
    },
  },

  loadingCompany: 'Loading company data…',
  pageFailed: 'This page could not be loaded',
  pageFailedBody: 'The company data is not available right now. Try again in a moment.',
  tryAgain: 'Try again',
  notFound: 'Company not found',
  notFoundBody: (ticker: string) => `We could not find "${ticker}". Check the symbol and try again.`,
  pageNotFound: 'This page does not exist',
  pageNotFoundBody: 'The address may have a mistake in it, or the page has moved.',
  toHome: 'To the home page',
  setupNeeded: 'One setting is missing',
  setupNeededBody: 'The SEC gives its data only to programs that say who is asking. Add this line, with your own name and '
    + 'email address, to the file .env.local in the project folder, then stop the site and start it again.',

  // Fundamentals without a stock.
  strong: {
    title: 'Strong tech and AI companies',
    intro: 'Large technology and AI companies whose latest results show a healthy business, the fastest growing first. The bars and the percentage are revenue; margin and cash flow are for twelve months. This describes the reports and is not advice. The share price is not part of the check.',
    loading: 'Checking the reports of the large companies. The first time takes a little longer.',
    failed: 'The company data is not available right now. Try again in a moment.',
    none: 'No company passes all the checks right now.',
    growth: 'revenue growth in a year',
    revenueTrend: (period: string) => `Revenue over the last periods, up to ${period}`,
    margins: { operatingMargin: 'Operating margin', netMargin: 'Net margin, not operating' },
    freeCashFlow: 'Free cash flow',
    netCash: 'Cash minus debt',
    cashOnly: 'Cash, no reported debt',
    onChart: (setup: string) => `On the chart: ${setup}`,
    watch: (concerns: Concern[]) => concerns.map((concern) => ({
      growsSlower: 'Growth is slowing', marginDown: 'Margin is down', cashFlowTurned: 'Cash flow was negative last quarter',
    } satisfies Record<Concern, string>)[concern]).join(' · '),
    others: (count: number) => `Checked, but not on the list (${count})`,
    whyNot: (obstacles: Obstacle[]) => sentence(obstacles.map((obstacle) => {
      if (obstacle.kind === 'outdated') return 'the latest figures available are too old';
      if (obstacle.kind === 'missing') return `no figure for ${{ growth: 'revenue growth', margin: 'profitability', cashFlow: 'free cash flow', debt: 'debt' }[obstacle.check]}`;
      return { growth: 'revenue growth is below 10%', margin: 'profitability is low', cashFlow: 'free cash flow is negative', debt: 'debt is high next to its cash flow' }[obstacle.check];
    }), ' and '),
    rulesTitle: 'How the companies were chosen',
    rules: 'A company is listed when its quarterly revenue grew at least 10% in a year, its operating profit is at least 20% of revenue, or at least 10% and improving, its free cash flow is positive, and three years of it would repay the debt that its cash does not cover. Profitability and cash flow are for the last twelve months.',
    checked: (count: number) => (count === 1 ? '1 company was checked.' : `${count} companies were checked.`),
    missing: (tickers: string) => `No figures for: ${tickers}.`,
  },

  // The Technical screen. Each part is edited by one workstream of docs/superpowers/plans/2026-12-24-technical-screen.md.
  technical: {
    // Workstream D: the chart page.
    chart: {
      loading: 'Loading prices…',
      failed: 'The prices could not be loaded right now.',
      updateFailed: 'The chart could not be updated. It shows what was loaded before.',
      changeFailed: 'This could not be saved. Try again.',
      candleLength: 'Length of a candle',
      timeframes: { '1d': 'Daily', '4h': '4 hours', '1h': '1 hour' } satisfies Record<Timeframe, string>,
      shownOnChart: 'Shown on the chart',
      layers: 'Layers',
      off: 'off',
      reported: 'Results reported',
      noneFound: 'none found',
      overlays: {
        sma200d: '200-day average', sma200w: '200-week average', ema21: 'EMA 21', ema9: 'EMA 9', volumeProfile: 'Volume by price',
        anchoredVwap: 'Anchored VWAP', levels: 'Support and resistance', trendLines: 'Trend lines', channel: 'Channel',
        pivots: 'Pivots', volume: 'Volume', cci20: 'CCI 20', earnings: 'Earnings reports',
      } satisfies Record<OverlaySwitch, string>,
      keyLines: {
        brokenResistance: 'Broken resistance', resistance: 'Resistance', support: 'Support', brokenSupport: 'Broken support',
      } satisfies Record<KeyLineRole, string>,
      setupNames: {
        breakout: 'Breakout', nearBreakout: 'Close to a breakout', momentum: 'Strong rise', average: 'Crossed the 200-day average',
        nearSupport: 'Close to support', breakdown: 'Broke support', unusual: 'Unusual volume',
      } satisfies Record<SetupGroup, string>,
      /** A few words at the candle where it happened. */
      setupMark: (event: SetupEvent): string => {
        switch (event.kind) {
          case 'break': return event.direction === 'up' ? 'Breakout' : 'Broke support';
          case 'near': return `${Math.abs(event.pctAway).toFixed(1)}% to ${event.side === 'above' ? 'a breakout' : 'support'}`;
          case 'average': return event.direction === 'up' ? 'Rose above the average' : 'Fell below the average';
          case 'momentum': return `+${event.risePct.toFixed(0)}% in three months`;
          case 'volume': return `Volume ${event.ratio.toFixed(1)} times the average`;
        }
      },
      onlySetup: 'What was found',
      mainView: 'Quick look',
      allLayers: 'All layers',
      fullScreen: 'Full screen',
      leaveFullScreen: 'Leave full screen',
      outlook: {
        title: 'The picture now',
        trend: { long: 'Long trend', medium: 'Medium trend' }, trends: { up: 'rising', down: 'falling', sideways: 'sideways' } satisfies Record<TrendState, string>,
        // Not "momentum": that word is kept for CCI.
        shortTerm: 'Short term',
        shortTerms: { strong: 'strong', weakening: 'weakening', recovering: 'recovering', weak: 'weak' } satisfies Record<ShortTerm, string>,
        volume: 'Volume', volumes: { high: 'high', normal: 'normal', low: 'low' } satisfies Record<VolumeState, string>,
        place: 'Price',
        places: {
          nearHigh: 'near the high of the year', upper: 'in the upper part of its year', middle: 'in the middle of its year',
          lower: 'in the lower part of its year', nearLow: 'near the low of the year',
        } satisfies Record<YearPlace, string>,
        trendLine: ({ kind, touches, valueNow }: TrendLine, since: string, currency: string): string =>
          `A ${kind === 'up' ? 'rising' : 'falling'} trend line has held since ${since}, with ${touches} touches. It is now at ${formatValue(valueNow, 'perShare', currency)}.`,
        channel: ({ slopePctPerMonth, to, halfWidth }: Channel, since: string, currency: string): string =>
          `Since ${since} the price has moved in a ${slopePctPerMonth > 0 ? 'rising' : 'falling'} channel, now between ${formatValue(to.mid - halfWidth, 'perShare', currency)} and ${formatValue(to.mid + halfWidth, 'perShare', currency)}.`,
        /** What would change the picture. */
        next: (above: NextPrice, below: NextPrice, currency: string): string => {
          const price = (value: number) => formatValue(value, 'perShare', currency);
          const percent = (value: number) => `${Math.abs(value).toFixed(1)}%`;
          return [
            `A close above ${price(above.price)}, ${percent(above.pctAway)} higher, would ${above.isYearExtreme ? 'be a new high of the year' : 'pass the nearest resistance'}.`,
            `A close below ${price(below.price)}, ${percent(below.pctAway)} lower, would ${below.isYearExtreme ? 'be a new low of the year' : 'break the nearest support'}.`,
          ].join(' ');
        },
      },
      chartLabel: (ticker: string) => `Candle chart of ${ticker}`,
      clickHint: 'Click a line, a level or the volume to hide it. Double-click a candle to start an Anchored VWAP there.',
      chooseLevels: 'Choose levels',
      levelKinds: { support: 'Support', resistance: 'Resistance', atPrice: 'At the price' } satisfies Record<Level['kind'], string>,
      newAnchor: 'Start an Anchored VWAP',
      pickCandle: 'Press the candle where it starts',
      keyHint: 'The left and right arrow keys move from candle to candle. Enter opens what can be done with the candle.',
      nowHidden: (name: string) => `${name} is hidden`,
      bringBack: 'Bring back',
      ohlc: { date: 'Date', open: 'Open', high: 'High', low: 'Low', close: 'Close', change: 'Change', volume: 'Volume' },
      volumeAverage: '50-bar volume average',
      anchorHere: 'Anchor VWAP here',
      close: 'Close',
      customAnchor: (date: string) => `VWAP from ${date}`,
      removeAnchor: (date: string) => `Remove the VWAP from ${date}`,

      readout: 'The state of the chart',
      readoutOpen: 'Details: the figures behind the picture',
      readoutNote: 'All figures here are from daily candles.',
      groups: { trend: 'Trend', averages: 'Price against its averages', momentum: 'Momentum, volume and range' },
      trends: { short: 'Short', medium: 'Medium', long: 'Long' },
      trendStates: { up: 'Up', down: 'Down', sideways: 'Sideways' } satisfies Record<TrendState, string>,
      channelPosition: 'Place in the channel (0% bottom, 100% top)',
      slope: 'Slope of the 200-day average, a month',
      emaCross: 'EMA 9 against EMA 21',
      emaStates: { above: 'Above', below: 'Below' },
      forDays: (days: number) => (days === 0 ? 'since the last day' : days === 1 ? 'for 1 day' : `for ${days} days`),
      cciZones: { overbought: 'overbought', oversold: 'oversold', neutral: 'neutral' },
      relVolume: 'Volume against its 50-day average',
      high52w: '52-week high',
      low52w: '52-week low',
      fromAverage: (pct: number): string => apart(pct, 'above it', 'below it', 'at it'),
      fromHigh: (pct: number): string => apart(pct, 'above the high', 'below the high', 'at the high'),
      fromLow: (pct: number): string => apart(pct, 'above the low', 'below the low', 'at the low'),
      notEnoughHistory: 'not enough history',
      noChannel: 'no clear channel',

      levelsTitle: 'Support and resistance',
      levelsNote: 'The chart shows the two nearest on each side, those you added, and the line that the sentence above the chart is about. A thicker line has more touches, or more recent ones. A weak level is old, or the price did not clearly turn there twice in the last year, so it is listed and not drawn.',
      level: 'Level',
      fromPrice: 'From the price',
      touches: 'Touches',
      lastTouch: 'Last touch',
      actions: 'Actions',
      levelDetails: (dates: string, score: string) => `Touched on ${dates}. Score ${score}.`,
      yours: 'yours',
      weak: 'weak',
      priceNow: 'Price now',
      noLevelOn: (side: 'support' | 'resistance', atExtreme: boolean): string => {
        const isUp = side === 'resistance';
        const none = isUp ? 'There is no resistance above the price' : 'There is no support below the price';
        return atExtreme ? `${none}, because the stock is at its ${isUp ? 'high' : 'low'} of the year or close to it.` : `${none}.`;
      },
      hide: 'Hide',
      hideLevel: (price: string) => `Hide the level at ${price}`,
      remove: 'Remove',
      removeLevel: (price: string) => `Remove the level at ${price}`,
      addLevel: 'Add level',
      levelPrice: 'Price of a new level',
      hiddenLevels: 'Hidden levels',
      restoreLevel: (price: string) => `Restore the level at ${price}`,
      restore: 'Restore',

      rules: 'How it is drawn',
      sensitivity: 'Levels and trend lines',
      sensitivities: { 3: 'More', 5: 'Normal', 8: 'Fewer' },
      sensitivityNote: 'How many turning points count. More finds smaller turns, so there are more levels and lines, and weaker ones.',
      channelLength: 'Length of the channel',
      channelLengths: { 60: '3 months', 120: '6 months', 250: '12 months' },
      channelNote: 'How far back the channel is fitted. A longer one shows the wider move and reacts more slowly.',

      source: (name: string, date: string) => `Prices: ${name}, as of ${date}`,
      sources: { yahoo: 'Yahoo Finance', twelvedata: 'Twelve Data', sample: 'sample data' } satisfies Record<CandleSourceId, string>,
      sessionOpen: 'session still open',
    },
    // Workstream E: the menu, the list and the explanations.
    shell: {
      nav: { label: 'Screens', ofStock: (ticker: string) => `Screens of ${ticker}`, fundamentals: 'Fundamentals', technical: 'Technical' },
      whatIs: (title: string) => `What is this: ${title}`,
      backToList: 'Back to Technical',
      interesting: {
        title: 'Interesting charts',
        /** The title of the screen once charts were found, in pieces, because their number is coloured. own: how many are of the watchlist. */
        found: (count: number, own: number): Piece[] => [
          { text: count === 1 ? '1 chart' : `${count} charts`, tone: 'setup' }, { text: count === 1 ? ' stands out now' : ' stand out now' },
          { text: own === 0 ? '.' : own < count ? `, ${own} of them in your watchlist.` : count === 1 ? ', in your watchlist.' : ', all in your watchlist.' },
        ],
        intro: 'The dashed line is the price or the average that it is about, and the dots are where the price touched it. The same line is on the chart that opens. This describes what happened and is not advice.',
        loading: 'Checking the charts of your watchlist and of the large stocks…',
        progress: (done: number, all: number) => `Checked ${done} of ${all} stocks. The list grows as the prices arrive.`,
        none: 'No chart stands out right now.',
        own: 'From your watchlist',
        noneOwn: 'None of your stocks stands out right now.',
        strong: 'Strong companies',
        strongRule: 'Companies from the list of strong companies in Fundamentals, chosen by their reports.',
        noneStrong: (inOwn: boolean) => `No ${inOwn ? 'other ' : ''}strong company stands out right now.`,
        readingReports: 'Reading the reports of the large companies, to see which of them are strong…',
        strongMark: 'Strong company',
        others: (count: number) => `Other large stocks (${count})`,
        checked: (count: number) => (count === 1 ? '1 stock was checked.' : `${count} stocks were checked.`),
        missing: (tickers: string) => `No prices for: ${tickers}.`,
        missingMany: (count: number) => `No prices for ${count} stocks.`,
        oldPrices: (date: string) => `Prices from ${date}`,
        smallChart: 'Closing prices of the last six months',
        groups: {
          breakout: 'Just broke out', nearBreakout: 'Close to a breakout', momentum: 'Strong rise', average: 'Crossed the 200-day average',
          nearSupport: 'Close to support', breakdown: 'Broke support', unusual: 'Unusual volume',
        } satisfies Record<SetupGroup, string>,
        /** What a stock must show to stand in the group. The numbers are those at the top of setups.ts. */
        rules: {
          breakout: 'In the last five trading days the price closed above a resistance that had held for at least three months, on high volume or with a sharp rise.',
          nearBreakout: 'Rising, and close to a resistance that has held for at least three months: the distance is smaller than what this stock moves on an ordinary day. The distance in percent is beside each stock.',
          momentum: 'Up at least 20% in three months, close to the high of the year, and above its 200-day average, which is rising.',
          average: 'The price moved to the other side of the average, after about two months or more on one side.',
          nearSupport: 'Falling, and close to a support that has held for at least three months: the distance is smaller than what this stock moves on an ordinary day. The distance in percent is beside each stock.',
          breakdown: 'In the last five trading days the price closed below a support that had held for at least three months, on high volume or with a sharp fall.',
          unusual: 'At least twice the average of the last 50 days.',
        } satisfies Record<SetupGroup, string>,
        event: (event: SetupEvent, complete: boolean): string => {
          const price = (value: number) => formatValue(value, 'perShare', 'USD');
          const percent = (value: number) => `${Math.abs(value).toFixed(1)}%`;
          if (event.kind === 'volume') {
            return `Volume was ${event.ratio.toFixed(1)} times its average${complete ? '' : ' on the last finished day'}, as the price ${event.movePct >= 0 ? 'rose' : 'fell'} ${percent(event.movePct)}.`;
          }
          if (event.kind === 'momentum') {
            const high = 'the highest close of the year';
            return `Up ${event.risePct.toFixed(0)}% in three months, ${event.pctFromHigh > -0.05 ? `to ${high}` : `and ${percent(event.pctFromHigh)} below ${high}`}.`;
          }
          if (event.kind === 'near') {
            return event.side === 'above' ? `${percent(event.pctAway)} below resistance at ${price(event.line.price)}, after rising ${percent(event.recentPct)} in five trading days.`
              : `${percent(event.pctAway)} above support at ${price(event.line.price)}, after falling ${percent(event.recentPct)} in five trading days.`;
          }
          const up = event.direction === 'up';
          const when = event.daysAgo === 0 ? (complete ? 'on the last trading day' : 'today, with the session still open')
            : event.daysAgo === 1 ? '1 trading day ago' : `${event.daysAgo} trading days ago`;
          if (event.kind === 'average') {
            return `${up ? 'Rose above' : 'Fell below'} its 200-day average ${when}, after ${months(event.held)} ${up ? 'below' : 'above'} it. The average is now at ${price(event.price)}.`;
          }
          return `Broke ${up ? 'above resistance' : 'below support'} at ${price(event.line.price)}${event.daysAgo === 0 ? '' : ','} ${when}, and is now ${percent(event.pctAway)} ${up ? 'above' : 'below'} it.`;
        },
        /** The facts behind an event, or null when it says everything itself. */
        why: (event: SetupEvent, days: (...times: number[]) => string[]): string | null => {
          if (event.kind === 'momentum') return 'The price is above its 200-day average, and the average is rising.';
          if (event.kind !== 'break' && event.kind !== 'near') return null;
          const { line } = event;
          const ceiling = event.kind === 'break' ? event.direction === 'up' : event.side === 'above';
          const beyond = ceiling ? 'above' : 'below';
          const name = `The ${ceiling ? 'resistance' : 'support'}`;
          const was = event.kind === 'break' ? 'was' : 'is';
          const extreme = `the ${ceiling ? 'high' : 'low'} of the year`;
          const [first, last] = days(...[...line.touches.slice(0, 1), ...line.touches.slice(-1)].map(({ t }) => t));
          const facts = line.own ? [`${name} ${was} a line you added.`]
            : line.touches.length === 1 ? [`${name} ${was} ${extreme}, from ${first}.`]
              : [
                `${ceiling ? 'Rises' : 'Falls'} stopped there ${line.touches.length} times between ${first} and ${last}, with no close ${beyond} it for ${months(line.held)}.`,
                ...(line.yearExtreme ? [`${name} ${was} also ${extreme}.`] : []),
              ];
          if (event.kind === 'near') facts.push(`A close ${beyond} it would be a ${ceiling ? 'breakout' : 'break of support'}.`);
          else if (event.volume !== null) {
            facts.push(event.volume >= STRONG_VOLUME ? `Volume on that day was ${event.volume.toFixed(1)} times its average.`
              : `Volume on that day was not unusual, but the ${ceiling ? 'rise' : 'fall'} was sharp.`);
          }
          return facts.join(' ');
        },
      },
      parts: {
        definition: 'What it is', calculation: 'How it is calculated', howToRead: 'How to read it',
        watchFor: 'What to watch for', ourRule: 'The rule used here',
      },
    },
    // Workstream F: the AI opinion.
    opinion: {
      title: 'What would change the picture',
      intro: 'An AI reads the figures of this page and says what would change the picture over the chart. It sees no chart and no news.',
      ask: 'Ask AI what would change it',
      asking: 'Reading the figures…',
      askAgain: 'Ask again',
      writtenBy: (model: string, time: string) => `Written by ${model} from the figures of this page, ${time}. Not advice.`,
      noKey: 'Add GEMINI_API_KEY to .env.local to get an answer.',
      failed: 'The answer could not be loaded. Try again.',
    },
  },
};

export type Messages = typeof en;

const he: Messages = {
  appName: 'דשבורד מניות',
  appDescription: 'דוחות, גרפים וחדשות של חברות שנסחרות בארה״ב, עם הסברים בשפה פשוטה.',
  aiCost: {
    title: isolateLatin('הוצאות על AI'),
    spent: (spent, limit) => `בערך ${spent.toFixed(2)}\u00a0₪ מתוך ${limit}\u00a0₪`,
    thisMonth: isolateLatin('כמה עלה ה-AI החודש, והגבול שבו הוא נעצר.'),
    reached: (hasRest) => isolateLatin(`${hasRest ? 'מה שנשאר עד הגבול לא מספיק לעבודה הבאה.' : 'הגענו לגבול.'} שום דבר חדש לא נשלח ל-AI, וכל מה שכבר נשמר ממשיך להופיע. העלאת הגבול ממשיכה את העבודה מיד, ובתחילת החודש הבא הספירה מתחילה מחדש.`),
    limit: 'גבול חודשי, בשקלים',
    limitHint: isolateLatin('בסכום הזה האתר מפסיק לשלוח עבודה ל-AI עד החודש הבא. 0 מכבה את ה-AI.'),
    save: 'שמירה',
    saved: 'נשמר',
    notSaved: 'לא ניתן היה לשמור את הגבול. אפשר לנסות שוב.',
    failed: 'לא ניתן היה לטעון את ההוצאות. אפשר לטעון את העמוד מחדש.',
    onWhat: 'על מה',
    parts: { videos: 'סרטונים של משקיעים', summary: 'סיכום החדשות', headlines: 'כותרות בעברית', review: 'סיכומי דוחות', opinion: 'הסברים על גרפים' },
    amount: (spent) => (spent < 0.01 ? 'פחות מ-0.01\u00a0₪' : `${spent.toFixed(2)}\u00a0₪`),
    estimate: (rate) => `${isolateLatin('זו הערכה, לפי המחירים בתשלום של Google בדצמבר 2026')}, בשער של ${rate}\u00a0₪ לדולר ובלי מע״מ. ${isolateLatin('מה שקובע הוא החיוב של Google.')}`,
    since: (date) => `הספירה התחילה ב-${date}. מה שהוצא לפני כן לא נכלל.`,
    unpriced: (model) => `המחיר של ${isolate(model)} לא ידוע כאן, ולכן נספר המחיר היקר ביותר.`,
    toLimit: 'לשינוי הגבול',
  },
  glossary: 'מילון מונחים',
  glossaryShort: 'מילון',
  glossaryMarket: 'השוק והדעות',
  glossaryEmpty: 'המילון עדיין בכתיבה.',
  inEnglish: 'באנגלית:',

  search: 'חיפוש לפי סימול או שם חברה',
  searchOpen: 'חיפוש',
  companies: 'חברות',
  searching: 'מחפש…',
  noCompanyFound: 'לא נמצאה חברה',
  searchNeedsSetup: `כדי לחפש צריך להוסיף פרטי קשר לקובץ ההגדרות ולהפעיל מחדש את האתר.${settingLine('SEC_CONTACT')}`,
  searchFailed: 'החיפוש לא זמין כרגע',

  home: {
    menu: 'בית',
    greetings: { morning: 'בוקר טוב', afternoon: 'צהריים טובים', evening: 'ערב טוב' },
    movers: (today) => (today ? 'הרשימה שלך היום' : 'הרשימה שלך'),
    moversMore: 'לרשימה',
    noMovers: 'עדיין אין מחירים לחברות שבמעקב.',
    reports: 'הדוחות הקרובים',
    inDays: (days) => (days <= 0 ? 'היום' : days === 1 ? 'מחר' : days === 2 ? 'בעוד יומיים' : `בעוד ${days} ימים`),
    around: (date) => `בסביבות ${date}`,
    investors: 'משקיעים',
    investorsMore: 'לכל הדעות',
    agree: 'מסכימים',
    disagree: 'חלוקים',
    byAi: isolateLatin('סיכום של AI מתוך הסרטונים שלהם.'),
    setups: 'גרפים שבולטים עכשיו',
    setupsMore: 'לכל הגרפים',
    noSetups: 'אין כרגע גרף שבולט ברשימה שלך או בחברות החזקות.',
    news: 'כותרות אחרונות',
    noNews: 'אין כותרות מ-7 הימים האחרונים.',
  },

  watchlist: 'רשימת מעקב',
  watchlistShort: 'מעקב',
  watchlistEmpty: 'רשימת המעקב ריקה. אפשר לחפש חברה ולהוסיף אותה.',
  watchlistFailed: 'לא ניתן היה לטעון את רשימת המעקב. אפשר לרענן את העמוד ולנסות שוב.',
  watchlistAdd: (ticker) => `הוספת ${ticker} לרשימת המעקב`,
  watchlistRemove: (ticker) => `הסרת ${ticker} מרשימת המעקב`,
  watchlistRemoveFailed: (ticker) => `לא ניתן היה להסיר את ${ticker}. אפשר לנסות שוב.`,
  watchlistUpdateFailed: 'לא ניתן היה לעדכן את רשימת המעקב. אפשר לנסות שוב.',
  addToWatchlist: 'הוספה למעקב',
  inWatchlist: 'במעקב',
  loading: 'טוען…',
  watchlistPrices: (date) => `מחירים של ${date}.`,
  watchlistUpdating: 'מעדכן מחירים…',
  watchlistPricesFailed: 'לא ניתן היה לעדכן את המחירים.',
  priceTrend: 'המחיר בשלושת החודשים האחרונים',
  priceFrom: (date) => `מחיר של ${date}`,
  nextReport: (date, estimated) => `הדוח הבא: ${estimated ? 'בסביבות ' : ''}${date}`,
  sortBy: 'מיון לפי',
  sorts: { mine: 'הסדר שלי', change: 'שינוי יומי', report: 'הדוח הבא' },
  changeOrder: 'שינוי הסדר',
  orderDone: 'סיום',
  moveUp: (ticker) => `להעלות את ${ticker}`,
  moveDown: (ticker) => `להוריד את ${ticker}`,
  orderFailed: 'הסדר לא נשמר. אפשר לנסות שוב.',

  priceAsOf: (date) => `המחיר נכון ל-${date}`,
  priceMissing: 'המחיר לא זמין',
  chartGroups: 'קבוצות גרפים',
  groups: {
    growth: 'צמיחה', profitability: 'רווחיות', cash: 'מזומן והשקעות',
    balance: 'מאזן ומניות', price: 'המחיר מול התוצאות',
  },
  moreCharts: (names) => (names.length === 1 ? `עוד גרף אחד: ${names[0]}` : `עוד ${names.length} גרפים: ${names.join(', ')}`),
  fewerCharts: 'להציג פחות גרפים',
  resultsOf: (period) => `התוצאות של ${period}`,
  market: { title: 'לפי המחיר הנוכחי', cap: 'שווי שוק', range52w: 'טווח 52 שבועות' },
  changeToday: 'שינוי יומי',
  companyNews: { title: 'חדשות אחרונות', loading: 'טוען כותרות…', none: 'אין חדשות על החברה מהשבועות האחרונים.', failed: 'לא ניתן היה לטעון את הכותרות.', translated: 'הכותרות תורגמו על ידי AI.' },
  checks: {
    title: 'הבדיקות של הדוחות האחרונים',
    passed: (count, all) => `עברה ${count} מתוך ${all}`,
    names: { growth: 'צמיחה', margin: 'רווחיות', cashFlow: 'תזרים', debt: 'חוב' },
    results: { passed: 'עברה', failed: 'לא עברה', missing: 'לא נבדק', notApplicable: 'לא רלוונטי' },
    outdated: 'הנתונים האחרונים שזמינים ישנים מדי לבדיקות.',
    reason: (check, { checks, growth, margin, freeCashFlow, netCash }) => {
      const result = checks[check];
      if (result === 'notApplicable') return 'הנתון הזה לא מתאר היטב חברה פיננסית.';
      switch (check) {
        case 'growth':
          if (result === 'missing') return 'אין נתון על צמיחת ההכנסות.';
          return result === 'passed' ? 'ההכנסות גדלו ב-10% לפחות בשנה.' : growth! < 0 ? 'ההכנסות ירדו לעומת אשתקד.' : 'ההכנסות גדלו בפחות מ-10% בשנה.';
        case 'margin': {
          if (result === 'missing') return 'אין נתון על הרווח ב-12 החודשים האחרונים.';
          const profit = margin.metric === 'operatingMargin' ? 'הרווח התפעולי' : 'הרווח הנקי';
          if (margin.value! < 0) return 'החברה הפסידה כסף ב-12 החודשים האחרונים.';
          if (margin.value! < FAIR_MARGIN) return `${profit} הוא פחות מ-10% מההכנסות.`;
          if (margin.value! >= GOOD_MARGIN) return `${profit} הוא 20% מההכנסות לפחות.`;
          return `${profit} הוא בין 10% ל-20% מההכנסות, ${result === 'passed' ? 'ובשיפור' : 'בלי שיפור ברור'}.`;
        }
        case 'cashFlow':
          if (result === 'missing') return 'אין נתון על התזרים החופשי ב-12 החודשים האחרונים.';
          return result === 'passed' ? 'התזרים החופשי ב-12 החודשים האחרונים חיובי.' : 'התזרים החופשי ב-12 החודשים האחרונים לא חיובי.';
        case 'debt':
          if (result === 'missing') return freeCashFlow !== null && netCash !== null ? 'אין תזרים חופשי חיובי שאפשר להשוות אליו את החוב.' : 'חסר נתון שצריך כדי לבדוק את החוב.';
          if (netCash === null) return 'לא נמצא חוב בדוחות.';
          if (netCash >= 0) return 'המזומן של החברה מכסה את כל החוב.';
          return `שלוש שנים של תזרים חופשי ${result === 'passed' ? '' : 'לא '}מספיקות לכסות את החוב שהמזומן לא מכסה.`;
      }
    },
  },
  review: {
    title: isolateLatin('סיכום של AI'),
    intro: isolateLatin('AI קורא את המספרים שבעמוד הזה ואת מה שהחברה אמרה על התוצאות האחרונות, ומסביר במילים פשוטות מה רואים בהם, מה השתנה ומה החברה צופה. הוא לא רואה חדשות ולא את מחיר המניה.'),
    ask: isolateLatin('לסכם את הדוחות עם AI'),
    asking: 'קורא את הדוחות…',
    watchFor: 'מה לבדוק בדוח הבא',
    latestReport: 'מה קרה בדוח האחרון',
    revenue: 'הכנסות', eps: 'רווח למניה, לפי החישוב של האנליסטים', expected: 'הציפייה הייתה',
    verdict: { above: 'מעל הציפיות', below: 'מתחת לציפיות', same: 'לפי הציפיות' },
    nextQuarter: 'ההכנסות שהאנליסטים צופים לרבעון הבא:',
    release: (date) => `הודעת החברה, ${date}`,
    withCall: '· גם משיחת המשקיעים',
    more: 'עוד פרטים',
    keyFigures: 'נתונים שהחברה מדגישה',
    before: 'קודם:',
    analysis: 'ניתוח החברה',
    parts: { outlook: 'מה החברה צופה', business: 'מה הניע את התוצאות', management: 'מה ההנהלה הדגישה', concerns: 'נקודות חולשה' },
    askReport: 'להוסיף מה החברה אמרה בדוח',
    writtenBy: (model, period, time) => `נכתב על ידי ${isolate(model)} לפי התוצאות של ${period} (${time}). לא המלצה. הסיכום נשמר עד שיהיו תוצאות חדשות.`,
    noKey: `כדי לקבל סיכום צריך להוסיף מפתח לקובץ ההגדרות.${settingLine('GEMINI_API_KEY')}`,
    failed: 'לא ניתן היה לטעון את הסיכום. אפשר לנסות שוב.',
  },
  period: 'תקופה',
  range: 'טווח',
  views: { quarterly: 'רבעוני', annual: 'שנתי' },
  ranges: { 20: '5 שנים', 12: '3 שנים', 4: 'שנה' },
  changes: { qoq: 'רבעוני', yoy: 'שנתי' },
  points: 'נק׳',
  flags: {
    derived: 'חושב מנתונים מצטברים מתחילת השנה',
    splitAdjusted: 'הותאם לפיצול מניות',
    possibleSplit: 'ייתכן פיצול מניות שלא הותאם',
  },
  source: (name) => `מקור: ${name}`,
  notAvailable: 'לא זמין לחברה הזאת.',
  noDataInRange: 'אין נתונים בטווח הזה.',
  notReported: 'נתונים שהחברה לא מדווחת',
  valuationBasis: (price) => `לפי התוצאות של 12 החודשים האחרונים ומחיר מניה של ${price}`,
  allFigures: 'כל המספרים',

  learnMore: 'הסבר מלא',
  learnMoreAbout: (title) => `הסבר מלא על ${title}`,
  forThisKind: 'בחברות מהסוג הזה',
  backTo: (ticker) => `חזרה ל-${ticker}`,
  keyFigures: 'מספרים מרכזיים',
  stats: {
    latest: 'הנתון האחרון', yearEarlier: 'לפני שנה', previousYear: 'בשנה הקודמת',
    highest: 'הגבוה ביותר בטווח', lowest: 'הנמוך ביותר בטווח', lastFour: 'ארבעת הרבעונים האחרונים יחד',
  },
  fullExplanation: 'ההסבר המלא',
  eachOnItsOwn: 'כל מדד בנפרד',
  termsOnPage: 'מונחים בעמוד הזה',
  otherCharts: 'גרפים נוספים',
  previous: 'הקודם',
  next: 'הבא',

  news: 'חדשות',
  newsAll: 'לכל החדשות',
  marketTitle: 'השוק בארה״ב',
  marketIndexes: { sp500: 'S&P 500', nasdaq: 'נאסד״ק' },
  marketFailed: 'מצב השוק לא זמין כרגע.',
  mood: {
    title: 'מצב הרוח בשוק',
    vix: 'תנודתיות צפויה (VIX)',
    vixAgainstYear: (share) => (share >= 0.5 ? `גבוה יותר מאשר ב-${Math.round(share * 100)}% מהימים בשנה האחרונה` : `נמוך יותר מאשר ב-${Math.round((1 - share) * 100)}% מהימים בשנה האחרונה`),
    vixMeaning: 'ה-VIX מראה כמה גדולות התנודות שסוחרי האופציות מצפים להן ב-S&P 500. הוא עולה כשהם חוששים.',
    elsewhere: 'מדדים אחרים, שהמספר שלהם מופיע רק באתר שלהם:',
    fearGreed: 'Fear & Greed באתר CNN',
    aaii: 'סקר המשקיעים השבועי של AAII',
  },
  newsCount: (count, isNew) => (isNew
    ? count === 0 ? 'אין כותרות חדשות מאז הביקור האחרון.' : count === 1 ? 'כותרת חדשה אחת מאז הביקור האחרון.' : `${count} כותרות חדשות מאז הביקור האחרון.`
    : count === 1 ? 'כותרת אחת מ-7 הימים האחרונים.' : `${count} כותרות מ-7 הימים האחרונים.`),
  newsUpdated: (time) => `עודכן: ${time}`,
  updating: 'מעדכן…',
  refresh: 'רענון',
  newsAbout: 'סינון חדשות לפי נושא',
  newsFilters: { all: 'הכול', stocks: 'המניות שלי', macro: 'מאקרו', ai: 'AI' },
  newsSummary: 'סיכום',
  newsSummaryMade: (time) => `נכתב על ידי AI לפי הכותרות והתקצירים (${time}). כדאי לבדוק במקור לפני שמסתמכים עליו.`,
  newsSummaryWorking: 'כותב סיכום…',
  newsTranslating: 'מתרגם כותרות…',
  newsUntranslated: { waiting: 'ממתין לתרגום…', english: 'באנגלית, כמו שפורסם' },
  newsSummaryFailed: 'לא ניתן היה לכתוב את סיכום ה-AI.',
  newsSummaryOld: 'לא ניתן היה לעדכן את סיכום ה-AI, ולכן מוצג הקודם.',
  newsTranslateFailed: 'חלק מהכותרות עדיין באנגלית, כי התרגום שלהן נכשל.',
  newsAiBroken: 'לא ניתן היה לטעון את סיכום ה-AI ואת התרגום.',
  newsTryAgain: 'לנסות שוב',
  newsTranslated: 'הכותרות תורגמו על ידי AI.',
  newsShowOriginal: 'להציג את המקור',
  newsShowTranslation: 'להציג את התרגום',
  newsFailed: 'לא ניתן היה לעדכן את החדשות. אפשר לנסות שוב.',
  newsEmpty: 'אין כאן חדשות מ-7 הימים האחרונים.',
  newsNew: 'חדש מאז הביקור האחרון',
  newsEarlier: 'מוקדם יותר',
  newsLatest: 'אחרונות',
  newsFilings: 'דיווחים ישנים יותר של החברות',
  newsAlsoIn: (count) => (count === 1 ? 'גם במקור נוסף אחד' : `גם ב-${count} מקורות נוספים`),
  showFewer: 'להציג פחות',
  showMore: (count) => (count === 1 ? 'להציג עוד אחת' : `להציג עוד ${count}`),
  newsSources: {
    sec: 'דיווחים ל-SEC', finnhub: 'Finnhub', yahoo: 'Yahoo Finance', fed: 'הבנק הפדרלי של ארה״ב',
    nvidia: 'חדר החדשות של Nvidia', trump: 'הפוסטים של טראמפ', marketwatch: 'MarketWatch', wsj: 'The Wall Street Journal',
  },

  voices: {
    menu: 'משקיעים',
    title: 'משקיעים',
    intro: (days) => `מה אמרו המשקיעים שאתה עוקב אחריהם בסרטונים שלהם ביוטיוב ב-${days} הימים האחרונים. אלה הדעות שלהם, לא עובדות ולא המלצה.`,
    failed: 'לא ניתן היה לטעון את המסך. אפשר לנסות שוב.',
    checked: (time) => `נבדק ${isolate(time)}`,
    checkNow: 'בדיקה עכשיו',
    checking: 'בודק…',
    working: (waiting) => (waiting === 0 ? 'מחפש סרטונים חדשים…' : waiting === 1 ? 'מסכם. סרטון אחד מחכה.' : `מסכם. ${waiting} סרטונים מחכים.`),
    workingNote: 'כל סרטון לוקח דקה או שתיים. אפשר לצאת מהעמוד, והעבודה נמשכת כל עוד האתר פועל.',
    waiting: (count) => (count === 1 ? 'סרטון אחד מחכה לסיכום.' : `${count} סרטונים מחכים לסיכום.`),
    empty: 'עדיין אין סיכומים.',
    moods: { bullish: 'שורי', bearish: 'דובי', mixed: 'מעורב', none: 'אין אמירה ברורה' },
    onMarket: 'על השוק',
    together: 'התמונה הכללית',
    madeAt: (time) => `נכתבה ${isolate(time)}`,
    latest: {
      title: 'הסרטונים האחרונים',
      unseen: (count) => (count === 0 ? 'ראית את כל הסרטונים האלה.' : count === 1 ? 'סרטון אחד שלא ראית.' : `${count} סרטונים שלא ראית.`),
      checked: (time) => `הערוצים נבדקו לאחרונה: ${isolate(time)}.`,
      waiting: 'מחכה לסיכום.',
      failed: 'הסיכום לא הצליח. יהיה ניסיון נוסף.',
      nothing: 'לא נרשמו דעות מהסרטון הזה.',
      markSeen: 'סימון כנצפה',
      seen: 'נצפה',
      seenOf: (title) => `נצפה: ${isolate(title)}`,
      more: (count) => (count === 1 ? 'עוד סרטון אחד' : `עוד ${count} סרטונים`),
      fewer: 'פחות סרטונים',
    },
    agree: 'על מה מסכימים',
    disagree: 'על מה חלוקים',
    noAgree: 'אין הסכמה ברורה בסרטונים האלה.',
    noDisagree: 'אין מחלוקת ברורה בסרטונים האלה.',
    whoThinksWhat: 'מי חושב מה',
    tableHint: 'לחיצה על מניה פותחת את ההסברים ואת הסרטונים.',
    wholeMarket: 'השוק כולו',
    toStock: (ticker) => `לעמוד של ${isolate(ticker)}`,
    each: 'כל אחד בנפרד',
    macro: 'הכלכלה והשוק',
    companies: 'חברות וענפים',
    stocksOf: 'המניות שעלו בסרטונים',
    noOutlook: 'לא נמצאה תחזית בסרטונים האחרונים.',
    videos: (count) => (count === 1 ? 'סרטון אחד' : `${count} סרטונים`),
    noVideos: 'אין סרטונים בימים האלה.',
    notRead: 'עדיין לא סוכם',
    kept: 'נוסף ידנית',
    removeVideo: 'הסרת הסרטון',
    removeVideoOf: (title) => `הסרת הסרטון: ${isolate(title)}`,
    videoRemoved: (title) => `הסרטון ${isolate(title)} הוסר וכבר לא נספר. כדי לנתח אותו מחדש, אפשר להוסיף את הקישור שלו.`,
    follow: (name) => `מעקב אחרי ${isolate(name)}`,
    following: 'במעקב',
    followAnyway: 'לעקוב בכל זאת',
    notFollowing: 'לא במעקב',
    followNote: 'כשהמתג כבוי לא מסכמים סרטונים חדשים, ומה שכבר נאמר נשאר. הדלקה מסכמת את 10 הימים האחרונים. אחרי 30 יום סרטון כבר לא נספר, ואחרי 90 הוא נמחק, חוץ ממה שהוספת ידנית.',
    removePerson: 'הסרת המשקיע',
    personRemoved: (channel) => `${isolate(channel)} הוסר מהרשימה.`,
    undo: 'ביטול',
    nobody: 'אין אף אחד ברשימה. אפשר להוסיף יוטיובר בכפתור שבראש העמוד.',
    add: {
      open: { person: 'הוספת יוטיובר', video: 'הוספת סרטון' },
      label: { person: 'קישור לערוץ יוטיוב', video: 'קישור לסרטון ביוטיוב' },
      hint: {
        person: 'סרטונים חדשים של הערוץ יסוכמו מעצמם. גם קישור לאחד הסרטונים שלו מתאים.',
        video: 'לסרטון אחד שחשוב לך, גם אם הוא ישן. הוא נשאר כאן עד שמסירים אותו. מי שעדיין לא ברשימה נוסף בלי מעקב.',
      },
      example: { person: 'https://www.youtube.com/@…', video: 'https://www.youtube.com/watch?v=…' },
      submit: 'הוספה',
      busy: 'בודק…',
      close: 'סגירה',
      sure: 'להוסיף בכל זאת',
      personAdded: (channel, waiting, monthly) => `מעכשיו עוקבים אחרי ${isolate(channel)}. ${
        waiting === 0 ? 'אין כרגע סרטון חדש לסכם.' : waiting === 1 ? 'סרטון אחד מהימים האחרונים מסוכם עכשיו.' : `${waiting} סרטונים מהימים האחרונים מסוכמים עכשיו.`}${
        monthly === null ? '' : ` הערוץ מעלה בערך ${monthly === 1 ? 'סרטון אחד' : `${monthly} סרטונים`} בחודש, בעלות של ${shekels(monthly)}.`}`,
      videoAdded: (channel, waiting, isNew) => `הסרטון נוסף אצל ${isolate(channel)}${waiting ? ' ומסוכם עכשיו. זה לוקח דקה או שתיים' : ''}.${isNew ? ' זה שם חדש ברשימה, בלי מעקב.' : ''}`,
      problems: {
        no_link: () => 'זה לא קישור לערוץ או לסרטון. צריך לפתוח אותו ביוטיוב ולהעתיק את הכתובת שלמעלה בדפדפן, או ללחוץ על "שיתוף" ולהעתיק את הקישור.',
        other_site: () => 'בינתיים אפשר להוסיף רק מיוטיוב.',
        playlist: () => 'זה קישור לפלייליסט. צריך לפתוח את הערוץ או סרטון אחד מתוכו, ולהעתיק את הקישור שלו.',
        channel_link: () => 'זה קישור לערוץ ולא לסרטון. כדי לעקוב אחריו יש את "הוספת יוטיובר".',
        not_found: () => 'אין עמוד כזה ביוטיוב, או שהוא פרטי. כדאי לבדוק שהקישור הועתק במלואו.',
        no_videos: (channel) => `לא נמצאו סרטונים רגילים אצל ${isolate(channel)}. עדיין אי אפשר לעקוב אחרי ערוצים שיש בהם רק שידורים חיים או Shorts.`,
        unavailable: () => 'לא התקבלה תשובה תקינה מיוטיוב. אפשר לנסות שוב עוד רגע.',
        already: (channel) => `זה כבר ברשימה: ${isolate(channel)}.`,
        many_videos: (channel, monthly) => `${isolate(channel)} מעלה בערך ${monthly} סרטונים בחודש. הסיכום של כולם עולה ${shekels(monthly)} בחודש.`,
        sample: () => 'אי אפשר להוסיף לנתונים לדוגמה.',
      },
    },
    onYouTube: (channel) => `${isolate(channel)} ביוטיוב`,
    watch: (person, title) => `לצפייה: ${person}, ${isolate(title)}`,
    onStock: {
      menu: 'חדשות ומשקיעים',
      title: 'מה חושבים המשקיעים שאתה עוקב אחריהם',
      none: 'אף אחד מהם לא דיבר על המניה הזאת ב-90 הימים האחרונים.',
      notNow: 'אין דעה מ-30 הימים האחרונים.',
      earlier: (count) => (count === 1 ? 'מה נאמר קודם' : `מה נאמר קודם, ב-${count} סרטונים`),
      madeBy: isolateLatin('הדעות שלהם, בסיכום של AI מתוך הסרטונים. לא המלצה.'),
      more: 'עוד מהם',
    },
    madeBy: isolateLatin('נכתב על ידי AI שצפה בסרטונים. הוא יכול לטעות בהבנה או לבלבל בין הדוברים, ולכן כדאי לפתוח את הסרטון לפני שמסתמכים על מה שכתוב כאן.'),
  },

  buyers: {
    menu: 'מי קונה ומוכר',
    short: 'קונים',
    title: 'מי קונה ומוכר',
    intro: isolateLatin('מה אנשים עשו עם כסף אמיתי, לפי מה שהם עצמם דיווחו ל-SEC. העסקה היא עובדה. הסיבה לה היא לרוב ניחוש, ולכן ליד כל עסקה כתוב מה היא יכולה להגיד ומה לא.'),
    show: 'מה להציג',
    parts: { insiders: 'מנהלים בחברות', funds: 'קרנות גדולות' },
    more: 'ההסבר המלא',
    failed: 'לא ניתן היה לטעון את המידע.',
    noContact: `ה-${isolate('SEC')} עונה רק כשיש פרטי קשר בקובץ ההגדרות.${settingLine('SEC_CONTACT')}`,
    tryAgain: 'לנסות שוב',
    noWatchlist: 'רשימת המעקב ריקה. החלק הזה עוסק בחברות שבה.',
    toWatchlist: 'לרשימת המעקב',
    source: isolateLatin('הדיווח ב-SEC'),
    toStock: (ticker) => `לעמוד של ${isolate(ticker)}`,
    insiders: {
      about: 'מנהלים וחברי דירקטוריון בחברות שברשימת המעקב שלך, בחצי השנה האחרונה.',
      loading: (done, all) => `קורא את הדיווחים: ${done} מתוך ${all} חברות. בפעם הראשונה זה לוקח דקה או שתיים.`,
      standsOut: 'מה בולט',
      nothing: 'כרגע שום דבר לא בולט ברשימת המעקב שלך. זה המצב הרגיל.',
      routine: 'שגרה או שקט',
      routineNote: 'לחיצה על חברה פותחת את העסקאות עצמן.',
      roles: { ceo: 'מנכ״ל/ית', cfo: 'סמנכ״ל/ית כספים', officer: 'הנהלה בכירה', director: 'דירקטוריון', holder: 'בעל/ת מניות גדול/ה' },
      facts: {
        severalBought: ({ people, dollars }) => `${people} מנהלים או חברי דירקטוריון קנו מניות${dollars ? `, יחד ב-${isolate(dollars)}` : ''}. לפחות שניים מהם באותו חודש.`,
        oneBought: ({ dollars, planned }) => `אדם אחד מההנהלה או מהדירקטוריון קנה מניות${dollars ? ` ב-${isolate(dollars)}` : ''}${planned ? ', לפי תוכנית שנקבעה מראש' : ''}.`,
        largeSale: ({ people, dollars, part }) => `${people === 1 ? 'אדם אחד מההנהלה או מהדירקטוריון מכר' : `${people} אנשים מההנהלה או מהדירקטוריון מכרו`} ${part ? `${isolate(part)} מההחזקה` : 'חלק גדול מההחזקה'}${dollars ? `, ב-${isolate(dollars)}` : ''}. המכירה לא סומנה כמתוכננת מראש.`,
        planned: ({ people, dollars }) => `${people === 1 ? 'אדם אחד מכר' : `${people === 2 ? 'שני' : people} אנשים מכרו`}${dollars ? ` ב-${isolate(dollars)}` : ''}, והכול תוכנן מראש.`,
        mixedSales: ({ people, dollars }) => `${people === 1 ? 'אדם אחד מכר' : `${people === 2 ? 'שני' : people} אנשים מכרו`}${dollars ? ` ב-${isolate(dollars)}` : ''}, חלק מזה תוכנן מראש, ואף אחד לא מכר חלק גדול.`,
        smallSales: ({ people, dollars }) => `${people === 1 ? 'אדם אחד מכר' : `${people === 2 ? 'שני' : people} אנשים מכרו`} חלק קטן מההחזקה${dollars ? `, ב-${isolate(dollars)}` : ''}.`,
        smallBuys: () => 'רק קניות קטנות מאוד.',
        holder: () => 'רק בעל מניות גדול קנה או מכר, והוא לא מנהל את החברה.',
        pay: () => 'רק מניות שהתקבלו כחלק מהשכר, או שהלכו לתשלום המס עליהן.',
        quiet: () => 'לא היו דיווחים.',
        none: () => isolateLatin('אין ל-SEC דיווחים כאלה על החברה. עד 2026 חברות זרות לא היו חייבות להגיש אותם.'),
      },
      meaning: {
        severalBought: 'זה נדיר. מוכרים מהרבה סיבות, אבל קונים בעיקר כשחושבים שהמחיר נמוך. גם הם יכולים לטעות, או להקדים.',
        oneBought: 'שווה מבט, כי זה כסף פרטי. אדם אחד הוא עדיין סימן חלש.',
        largeSale: 'כדאי לשים לב, אבל זה לא פסק דין על החברה. אנשים מוכרים גם כדי לשלם מס, לקנות בית או לפזר סיכון.',
      },
      alsoSold: (people) => (people === 1 ? 'באותם חודשים אדם אחד מההנהלה או מהדירקטוריון גם מכר.' : `באותם חודשים ${people} אנשים מההנהלה ומהדירקטוריון מכרו.`),
      bought: (dollars, shares) => (dollars ? `קנייה ב-${isolate(dollars)}` : `קנייה של ${isolate(shares)} מניות`),
      sold: (dollars, shares) => (dollars ? `מכירה ב-${isolate(dollars)}` : `מכירה של ${isolate(shares)} מניות`),
      part: (percent) => `${isolate(percent)} מההחזקה`,
      days: (days, from, to) => (days === 1 ? from : `${days} ימים, ${from} עד ${to}`),
      planned: 'תוכנן מראש',
      onlyLatest: (read, reports) => `לפי ${read} מתוך ${reports} הדיווחים, מהאחרון אחורה.`,
      failedFor: (tickers) => `לא ניתן היה לטעון את הדיווחים של ${isolate(tickers)}.`,
    },
    funds: {
      about: (quarter, filed) => `מה ${FUNDS.length} קרנות מוכרות החזיקו ב-${quarter}, לעומת הרבעון שלפניו. הדיווחים הגיעו עד ${filed}, ולכן ייתכן שחלק מזה כבר השתנה.`,
      loading: (done, all) => `קורא את הדיווחים: ${done} מתוך ${all} קרנות.`,
      watched: 'ברשימת המעקב שלך',
      watchedNote: 'לחיצה על מניה מראה מה כל קרן עשתה.',
      notHeld: (tickers) => `אף אחת מהקרנות לא דיווחה על מניות של ${isolate(tickers)}.`,
      noneHeld: 'אף אחת מהקרנות לא דיווחה על מניות של חברה מרשימת המעקב שלך.',
      tally: (up, down, same) => `${[
        up && (up === 1 ? 'קרן אחת קנתה' : `${up} קנו`), down && (down === 1 ? 'אחת מכרה' : `${down} מכרו`), same && (same === 1 ? 'אחת לא שינתה' : `${same} לא שינו`),
      ].filter(Boolean).join(', ')}.`,
      heaviest: (fund, percent) => `המשקל הגדול ביותר הוא אצל ${isolate(fund)}: ${isolate(percent)} מהמניות שלה.`,
      each: 'כל קרן בנפרד',
      size: (count, total) => `${count} חברות, ${isolate(total)} בסך הכול`,
      largest: 'ההחזקות הגדולות',
      changes: 'השינויים העיקריים ברבעון',
      noChanges: 'אין שינויים גדולים.',
      noBefore: 'אין דיווח קודם להשוות אליו.',
      onDay: (quarter, filed) => `נכון ל-${quarter}, דווח ב-${filed}.`,
      elsewhere: (quarter) => `מאז ${quarter} חברה אחרת מדווחת בשם הקרן, ולכן זה הדיווח האחרון שלה עצמה.`,
      weight: (percent) => `${isolate(percent)} מהקרן`,
      weightBefore: (percent) => `היה ${isolate(percent)} מהקרן`,
      options: 'יש לה גם אופציות על המניה',
      move: (move, change) => {
        const percent = isolate(`${Math.round(Math.abs(change ?? 0) * 100)}%`);
        if (move === 'added') return change! >= 2 ? `מחזיקה פי ${Math.round(change! + 1)} מניות` : `הגדילה ב-${percent}`;
        if (move === 'reduced') return change! <= -0.9 ? 'מכרה כמעט הכול' : `הקטינה ב-${percent}`;
        return { new: 'חדשה', sold: 'מכרה הכול', same: 'בלי שינוי' }[move];
      },
      failedFor: (names) => `לא ניתן היה לטעון את הדיווחים של ${isolate(names)}.`,
    },
    read: {
      title: 'איך קוראים את זה',
      insiders: [
        'קנייה אומרת יותר ממכירה. יש הרבה סיבות למכור, ורק סיבה נפוצה אחת לקנות.',
        'מכירה שתוכננה מראש הוחלטה לפני חודשים, ולכן היא לא אומרת כלום על היום.',
        'מנהלים מקבלים חלק גדול מהשכר במניות. למכור מהן בכל רבעון זה רגיל.',
        'גם מנהלים מקדימים או טועים. זה עוד דבר לבדוק, ולא סיבה לפעול.',
      ],
      funds: [
        'התמונה ישנה: היא מראה את היום האחרון של הרבעון, ומתפרסמת עד 45 יום אחריו.',
        'יש בה רק מניות שנסחרות בארה״ב. מזומן, אג״ח, מניות זרות והימורים על ירידה לא מופיעים.',
        'החזקה שהיא חלק גדול מהקרן אומרת יותר מקנייה ששווה עשירית אחוז ממנה.',
        'הקרן לא מסבירה למה קנתה ומתי תמכור. מי שמעתיק אותה מעתיק חצי החלטה.',
      ],
    },
  },

  loadingCompany: 'טוען את נתוני החברה…',
  pageFailed: 'לא ניתן היה לטעון את העמוד',
  pageFailedBody: 'נתוני החברה לא זמינים כרגע. אפשר לנסות שוב בעוד רגע.',
  tryAgain: 'ניסיון נוסף',
  notFound: 'החברה לא נמצאה',
  notFoundBody: (ticker) => `לא מצאנו את "${ticker}". אפשר לבדוק את הסימול ולנסות שוב.`,
  pageNotFound: 'העמוד הזה לא קיים',
  pageNotFoundBody: 'ייתכן שיש טעות בכתובת, או שהעמוד עבר למקום אחר.',
  toHome: 'למסך הבית',
  setupNeeded: 'חסרה הגדרה אחת',
  setupNeededBody: `${isolateLatin('ה-SEC נותן נתונים רק לתוכנות שאומרות מי מבקש אותם. צריך להוסיף את השורה הזאת, עם שם וכתובת מייל אמיתיים, '
    + 'לקובץ ההגדרות בתיקיית הפרויקט, ואז לעצור את האתר ולהפעיל אותו שוב.')}\n${isolate('.env.local')}`,

  strong: {
    title: isolateLatin('חברות טכנולוגיה ו-AI חזקות'),
    intro: 'חברות גדולות שהתוצאות האחרונות שלהן מראות עסק במצב טוב, מהצמיחה המהירה לאיטית. העמודות ואחוז הצמיחה הם של ההכנסות, והרווח והתזרים הם של 12 חודשים. זה תיאור של הדוחות, ולא המלצה. מחיר המניה לא נכלל בבדיקה.',
    loading: 'בודק את הדוחות של החברות הגדולות. הבדיקה הראשונה לוקחת קצת יותר זמן.',
    failed: 'נתוני החברות לא זמינים כרגע. אפשר לנסות שוב בעוד רגע.',
    none: 'אין כרגע חברה שעומדת בכל התנאים.',
    growth: 'צמיחת הכנסות בשנה',
    revenueTrend: (period) => `ההכנסות בתקופות האחרונות, עד ${periodLabel(period, 'he')}`,
    margins: { operatingMargin: 'שולי רווח תפעולי', netMargin: 'שולי רווח נקי, לא תפעולי' },
    freeCashFlow: 'תזרים חופשי',
    netCash: 'מזומן פחות חוב',
    cashOnly: 'מזומן, בלי חוב מדווח',
    onChart: (setup) => `בגרף: ${setup}`,
    watch: (concerns) => concerns.map((concern) => ({
      growsSlower: 'הצמיחה מאטה', marginDown: 'שולי הרווח ירדו', cashFlowTurned: 'התזרים היה שלילי ברבעון האחרון',
    })[concern]).join(' · '),
    others: (count) => `נבדקו ולא נכנסו לרשימה (${count})`,
    whyNot: (obstacles) => sentence(obstacles.map((obstacle) => {
      if (obstacle.kind === 'outdated') return 'הנתונים האחרונים שזמינים ישנים מדי';
      if (obstacle.kind === 'missing') return `אין נתון על ${{ growth: 'צמיחת ההכנסות', margin: 'הרווחיות', cashFlow: 'התזרים החופשי', debt: 'החוב' }[obstacle.check]}`;
      return { growth: 'ההכנסות צמחו בפחות מ-10% או ירדו', margin: 'הרווחיות נמוכה', cashFlow: 'התזרים החופשי שלילי', debt: 'החוב גבוה ביחס לתזרים' }[obstacle.check];
    }), ' ו'),
    rulesTitle: 'איך נבחרו החברות',
    rules: 'חברה נכנסת לרשימה כשההכנסות ברבעון האחרון צמחו ב-10% לפחות בשנה, הרווח התפעולי הוא 20% מההכנסות לפחות, או 10% לפחות ובשיפור, התזרים החופשי חיובי, ושלוש שנים כאלה של תזרים מספיקות לכסות את החוב שהמזומן לא מכסה. הרווחיות והתזרים הם של 12 החודשים האחרונים.',
    checked: (count) => (count === 1 ? 'נבדקה חברה אחת.' : `נבדקו ${count} חברות.`),
    missing: (tickers) => `אין נתונים עבור: ${isolate(tickers)}.`,
  },

  // The Technical screen. Each part is edited by one workstream of docs/superpowers/plans/2026-12-24-technical-screen.md.
  technical: {
    // Workstream D: the chart page.
    chart: {
      loading: 'טוען מחירים…',
      failed: 'לא ניתן היה לטעון את המחירים כרגע.',
      updateFailed: 'לא ניתן היה לעדכן את הגרף. מוצג מה שנטען קודם.',
      changeFailed: 'השינוי לא נשמר. אפשר לנסות שוב.',
      candleLength: 'אורך הנר',
      timeframes: { '1d': 'יומי', '4h': '4 שעות', '1h': 'שעה' },
      shownOnChart: 'מה מוצג על הגרף',
      layers: 'שכבות',
      off: 'מוסתר',
      reported: 'פורסמו תוצאות',
      noneFound: 'לא נמצאו',
      overlays: {
        sma200d: 'ממוצע 200 יום', sma200w: 'ממוצע 200 שבועות', ema21: 'EMA 21', ema9: 'EMA 9', volumeProfile: 'נפח לפי מחיר',
        anchoredVwap: 'Anchored VWAP', levels: 'תמיכה והתנגדות', trendLines: 'קווי מגמה', channel: 'תעלה',
        pivots: 'נקודות מפנה', volume: 'נפח מסחר', cci20: 'CCI 20', earnings: 'ימי דוחות',
      },
      keyLines: {
        brokenResistance: 'ההתנגדות שנפרצה', resistance: 'התנגדות', support: 'תמיכה', brokenSupport: 'התמיכה שנשברה',
      },
      setupNames: {
        breakout: 'פריצה', nearBreakout: 'לקראת פריצה', momentum: 'עלייה חזקה', average: 'חציית ממוצע 200 הימים',
        nearSupport: 'קרובה לתמיכה', breakdown: 'שבירת תמיכה', unusual: 'נפח מסחר חריג',
      },
      setupMark: (event) => {
        switch (event.kind) {
          case 'break': return event.direction === 'up' ? 'כאן פרצה' : 'כאן נשברה התמיכה';
          case 'near': return `עוד ${isolate(`${Math.abs(event.pctAway).toFixed(1)}%`)} ${event.side === 'above' ? 'לפריצה' : 'לתמיכה'}`;
          case 'average': return event.direction === 'up' ? 'עלתה מעל הממוצע' : 'ירדה מתחת לממוצע';
          case 'momentum': return `עלייה של ${isolate(`${event.risePct.toFixed(0)}%`)} בשלושה חודשים`;
          case 'volume': return `נפח פי ${isolate(event.ratio.toFixed(1))} מהממוצע`;
        }
      },
      onlySetup: 'מה נמצא',
      mainView: 'מבט מהיר',
      allLayers: 'כל השכבות',
      fullScreen: 'מסך מלא',
      leaveFullScreen: 'יציאה ממסך מלא',
      outlook: {
        title: 'התמונה עכשיו',
        trend: { long: 'מגמה ארוכה', medium: 'מגמה בינונית' }, trends: { up: 'עולה', down: 'יורדת', sideways: 'מדשדשת' },
        shortTerm: 'הטווח הקצר', shortTerms: { strong: 'חזק', weakening: 'נחלש', recovering: 'מתאושש', weak: 'חלש' },
        volume: 'נפח', volumes: { high: 'גבוה', normal: 'רגיל', low: 'נמוך' },
        place: 'מחיר',
        places: {
          nearHigh: 'קרוב לשיא השנה', upper: 'בחלק העליון של השנה', middle: 'באמצע הטווח של השנה',
          lower: 'בחלק התחתון של השנה', nearLow: 'קרוב לשפל השנה',
        },
        trendLine: ({ kind, touches, valueNow }, since, currency) =>
          `קו מגמה ${kind === 'up' ? 'עולה' : 'יורד'} מחזיק מאז ${since}, עם ${touches} נגיעות. הוא עובר עכשיו ב-${isolate(formatValue(valueNow, 'perShare', currency))}.`,
        channel: ({ slopePctPerMonth, to, halfWidth }, since, currency) =>
          `מאז ${since} המחיר נע בתוך תעלה ${slopePctPerMonth > 0 ? 'עולה' : 'יורדת'}, שנמצאת עכשיו בין ${isolate(formatValue(to.mid - halfWidth, 'perShare', currency))} ל-${isolate(formatValue(to.mid + halfWidth, 'perShare', currency))}.`,
        next: (above, below, currency) => {
          const price = (value: number) => isolate(formatValue(value, 'perShare', currency));
          const percent = (value: number) => isolate(`${Math.abs(value).toFixed(1)}%`);
          return [
            `סגירה מעל ${price(above.price)}, עוד ${percent(above.pctAway)} למעלה, ${above.isYearExtreme ? 'תהיה שיא שנתי חדש' : 'תעבור את ההתנגדות הקרובה'}.`,
            `סגירה מתחת ל-${price(below.price)}, עוד ${percent(below.pctAway)} למטה, ${below.isYearExtreme ? 'תהיה שפל שנתי חדש' : 'תשבור את התמיכה הקרובה'}.`,
          ].join(' ');
        },
      },
      chartLabel: (ticker) => `גרף נרות של ${ticker}`,
      clickHint: isolateLatin('לחיצה על קו, על רמה או על הנפח מסתירה אותם. לחיצה כפולה על נר מאפשרת להתחיל ממנו Anchored VWAP.'),
      chooseLevels: 'בחירת רמות',
      levelKinds: { support: 'תמיכה', resistance: 'התנגדות', atPrice: 'במחיר עצמו' },
      newAnchor: isolateLatin('התחלת Anchored VWAP'),
      pickCandle: 'לוחצים על הנר שממנו מתחילים',
      keyHint: 'החיצים ימינה ושמאלה עוברים מנר לנר. מקש הכניסה פותח את מה שאפשר לעשות עם הנר.',
      nowHidden: (name) => isolateLatin(`הוסתר: ${name}`),
      bringBack: 'החזרה לגרף',
      ohlc: { date: 'תאריך', open: 'פתיחה', high: 'גבוה', low: 'נמוך', close: 'סגירה', change: 'שינוי', volume: 'נפח' },
      volumeAverage: 'ממוצע נפח של 50 נרות',
      anchorHere: isolateLatin('להתחיל VWAP מכאן'),
      close: 'סגירה',
      customAnchor: (date) => isolateLatin(`VWAP מ-${date}`),
      removeAnchor: (date) => isolateLatin(`הסרת ה-VWAP מ-${date}`),

      readout: 'מצב הגרף',
      readoutOpen: 'פירוט: המספרים שמאחורי התמונה',
      readoutNote: 'כל הנתונים כאן מחושבים מנרות יומיים.',
      groups: { trend: 'מגמה', averages: 'המחיר מול הממוצעים', momentum: 'מומנטום, נפח וטווח' },
      trends: { short: 'טווח קצר', medium: 'טווח בינוני', long: 'טווח ארוך' },
      trendStates: { up: 'עולה', down: 'יורדת', sideways: 'מדשדשת' },
      channelPosition: isolateLatin('המיקום בתעלה (0% למטה, 100% למעלה)'),
      slope: 'שיפוע ממוצע 200 יום, לחודש',
      emaCross: isolateLatin('EMA 9 מול EMA 21'),
      emaStates: { above: 'מעל', below: 'מתחת' },
      forDays: (days) => (days === 0 ? 'מהיום האחרון' : days === 1 ? 'כבר יום אחד' : `כבר ${days} ימים`),
      cciZones: { overbought: 'קניית יתר', oversold: 'מכירת יתר', neutral: 'ניטרלי' },
      relVolume: 'נפח המסחר מול ממוצע 50 יום',
      high52w: 'שיא של 52 שבועות',
      low52w: 'שפל של 52 שבועות',
      fromAverage: (pct) => apart(pct, 'מעל הממוצע', 'מתחת לממוצע', 'על הממוצע'),
      fromHigh: (pct) => apart(pct, 'מעל השיא', 'מתחת לשיא', 'בשיא'),
      fromLow: (pct) => apart(pct, 'מעל השפל', 'מתחת לשפל', 'בשפל'),
      notEnoughHistory: 'אין מספיק היסטוריה',
      noChannel: 'אין תעלה ברורה',

      levelsTitle: 'תמיכה והתנגדות',
      levelsNote: 'בגרף מופיעות שתי הרמות הקרובות בכל צד, הרמות שהוספת, והקו שעליו מדבר המשפט שמעל הגרף. קו עבה יותר מסמן יותר נגיעות, או נגיעות חדשות יותר. רמה חלשה היא רמה ישנה, או מחיר שהמניה לא הסתובבה בו בבירור פעמיים בשנה האחרונה. היא מופיעה ברשימה ולא בגרף.',
      level: 'רמה',
      fromPrice: 'מרחק מהמחיר',
      touches: 'נגיעות',
      lastTouch: 'נגיעה אחרונה',
      actions: 'פעולות',
      levelDetails: (dates, score) => isolateLatin(`נגיעות: ${dates}. ציון ${score}.`),
      yours: 'שלך',
      weak: 'חלשה',
      priceNow: 'המחיר עכשיו',
      noLevelOn: (side, atExtreme) => {
        const isUp = side === 'resistance';
        const none = isUp ? 'אין התנגדות מעל המחיר' : 'אין תמיכה מתחת למחיר';
        return atExtreme ? `${none}, כי המניה ${isUp ? 'נמצאת בשיא של השנה' : 'נמצאת בשפל של השנה'} או קרוב אליו.` : `${none}.`;
      },
      hide: 'הסתרה',
      hideLevel: (price) => isolateLatin(`הסתרת הרמה ב-${price}`),
      remove: 'הסרה',
      removeLevel: (price) => isolateLatin(`הסרת הרמה ב-${price}`),
      addLevel: 'הוספת רמה',
      levelPrice: 'מחיר של רמה חדשה',
      hiddenLevels: 'רמות מוסתרות',
      restoreLevel: (price) => isolateLatin(`החזרת הרמה ב-${price}`),
      restore: 'החזרה',

      rules: 'איך זה מצויר',
      sensitivity: 'רמות וקווי מגמה',
      sensitivities: { 3: 'יותר', 5: 'רגיל', 8: 'פחות' },
      sensitivityNote: 'כמה נקודות מפנה נספרות. ״יותר״ מוצא גם תפניות קטנות, ולכן יש יותר רמות וקווים, אבל חלשים יותר.',
      channelLength: 'אורך התעלה',
      channelLengths: { 60: '3 חודשים', 120: '6 חודשים', 250: '12 חודשים' },
      channelNote: 'כמה אחורה התעלה מחושבת. תעלה ארוכה מראה את המהלך הרחב, ומגיבה לאט יותר.',

      source: (name, date) => `מחירים: ${isolate(name)}, נכון ל-${date}`,
      sources: { yahoo: 'Yahoo Finance', twelvedata: 'Twelve Data', sample: 'נתונים לדוגמה' },
      sessionOpen: 'המסחר עוד פתוח',
    },
    // Workstream E: the menu, the list and the explanations.
    shell: {
      nav: { label: 'מסכים', fundamentals: 'פונדמנטלי', ofStock: (ticker) => `המסכים של ${ticker}`, technical: 'טכני' },
      whatIs: (title) => `מה זה: ${title}`,
      backToList: 'חזרה למסך הטכני',
      interesting: {
        title: 'גרפים מעניינים',
        found: (count, own) => [
          { text: count === 1 ? 'גרף אחד' : `${count} גרפים`, tone: 'setup' }, { text: count === 1 ? ' בולט עכשיו' : ' בולטים עכשיו' },
          { text: own === 0 ? '.' : own < count ? `, ${own === 1 ? 'אחד' : own} מהם ברשימה שלך.` : count === 1 ? ', והוא ברשימה שלך.' : ', כולם ברשימה שלך.' },
        ],
        intro: 'הקו המקווקו הוא המחיר או הממוצע שמדובר בו, והנקודות הן המקומות שבהם המחיר נגע בו. אותו קו מופיע גם בגרף שנפתח. זה תיאור של מה שקרה, ולא המלצה.',
        loading: 'בודק את הגרפים של רשימת המעקב ושל המניות הגדולות…',
        progress: (done, all) => `נבדקו ${done} מתוך ${all} מניות. הרשימה מתארכת ככל שהמחירים מגיעים.`,
        none: 'אין כרגע גרף שבולט במיוחד.',
        own: 'מרשימת המעקב שלך',
        noneOwn: 'אף אחת מהמניות שלך לא בולטת כרגע.',
        strong: 'חברות חזקות',
        strongRule: 'חברות מרשימת החברות החזקות במסך הפונדמנטלי, שנבחרו לפי הדוחות שלהן.',
        noneStrong: (inOwn) => `אין כרגע חברה חזקה ${inOwn ? 'נוספת ' : ''}שהגרף שלה בולט.`,
        readingReports: 'קורא את הדוחות של החברות הגדולות, כדי לדעת אילו מהן חזקות…',
        strongMark: 'חברה חזקה',
        others: (count) => `שאר המניות הגדולות (${count})`,
        checked: (count) => (count === 1 ? 'נבדקה מניה אחת.' : `נבדקו ${count} מניות.`),
        missing: (tickers) => isolateLatin(`אין מחירים עבור: ${tickers}.`),
        missingMany: (count) => `אין מחירים ל-${count} מניות.`,
        oldPrices: (date) => `מחירים מ-${date}`,
        smallChart: 'מחירי הסגירה בחצי השנה האחרונה',
        groups: {
          breakout: 'פרצו עכשיו', nearBreakout: 'לקראת פריצה', momentum: 'עלייה חזקה', average: 'חצו את ממוצע 200 הימים',
          nearSupport: 'קרובות לתמיכה', breakdown: 'שברו תמיכה', unusual: 'נפח מסחר חריג',
        },
        rules: {
          breakout: 'בחמשת ימי המסחר האחרונים המחיר סגר מעל התנגדות שהחזיקה לפחות שלושה חודשים, בנפח גבוה או בעלייה חדה.',
          nearBreakout: 'בעלייה, וקרובות להתנגדות שמחזיקה לפחות שלושה חודשים: המרחק קטן מהתנועה של יום רגיל במניה הזאת. המרחק באחוזים כתוב ליד כל מניה.',
          momentum: 'עלייה של לפחות 20% בשלושה חודשים, קרוב לשיא השנה ומעל ממוצע 200 הימים, שנמצא בעלייה.',
          average: 'המחיר עבר לצד השני של הממוצע, אחרי כחודשיים או יותר בצד אחד.',
          nearSupport: 'בירידה, וקרובות לתמיכה שמחזיקה לפחות שלושה חודשים: המרחק קטן מהתנועה של יום רגיל במניה הזאת. המרחק באחוזים כתוב ליד כל מניה.',
          breakdown: 'בחמשת ימי המסחר האחרונים המחיר סגר מתחת לתמיכה שהחזיקה לפחות שלושה חודשים, בנפח גבוה או בירידה חדה.',
          unusual: 'לפחות פי שניים מהממוצע של 50 הימים האחרונים.',
        },
        event: (event, complete) => {
          const price = (value: number) => isolate(formatValue(value, 'perShare', 'USD'));
          const percent = (value: number) => isolate(`${Math.abs(value).toFixed(1)}%`);
          if (event.kind === 'volume') {
            return `נפח המסחר היה פי ${isolate(event.ratio.toFixed(1))} מהממוצע${complete ? '' : ' ביום המסחר האחרון שהסתיים'}, והמחיר ${event.movePct >= 0 ? 'עלה' : 'ירד'} באותו יום ${percent(event.movePct)}.`;
          }
          if (event.kind === 'momentum') {
            const high = 'שיא הסגירות של השנה';
            return `עלתה ${isolate(`${event.risePct.toFixed(0)}%`)} בשלושה חודשים, ונמצאת ${event.pctFromHigh > -0.05 ? `ב${high}` : `${percent(event.pctFromHigh)} מתחת ל${high}`}.`;
          }
          if (event.kind === 'near') {
            return event.side === 'above' ? `נמצאת ${percent(event.pctAway)} מתחת להתנגדות ב-${price(event.line.price)}, אחרי עלייה של ${percent(event.recentPct)} בחמישה ימי מסחר.`
              : `נמצאת ${percent(event.pctAway)} מעל התמיכה ב-${price(event.line.price)}, אחרי ירידה של ${percent(event.recentPct)} בחמישה ימי מסחר.`;
          }
          const up = event.direction === 'up';
          const when = event.daysAgo === 0 ? (complete ? 'ביום המסחר האחרון' : 'היום, כשהמסחר עוד פתוח')
            : event.daysAgo === 1 ? 'לפני יום מסחר אחד' : `לפני ${event.daysAgo} ימי מסחר`;
          if (event.kind === 'average') {
            return `${up ? 'עלתה מעל ממוצע' : 'ירדה מתחת לממוצע'} 200 הימים ${when}, אחרי ${monthsInHebrew(event.held)} ${up ? 'מתחתיו' : 'מעליו'}. הממוצע נמצא עכשיו ב-${price(event.price)}.`;
          }
          return `${up ? 'פרצה את ההתנגדות' : 'שברה את התמיכה'} ב-${price(event.line.price)} ${when}, ונמצאת עכשיו ${percent(event.pctAway)} ${up ? 'מעליה' : 'מתחתיה'}.`;
        },
        why: (event, days) => {
          if (event.kind === 'momentum') return 'המחיר נמצא מעל ממוצע 200 הימים, והממוצע עולה.';
          if (event.kind !== 'break' && event.kind !== 'near') return null;
          const { line } = event;
          const ceiling = event.kind === 'break' ? event.direction === 'up' : event.side === 'above';
          const beyond = ceiling ? 'מעליה' : 'מתחתיה';
          const name = ceiling ? 'ההתנגדות' : 'התמיכה';
          const was = event.kind === 'break' ? 'הייתה' : 'היא';
          const extreme = ceiling ? 'שיא השנה' : 'שפל השנה';
          const [first, last] = days(...[...line.touches.slice(0, 1), ...line.touches.slice(-1)].map(({ t }) => t));
          const facts = line.own ? [`${name} ${was} קו שהוספת לגרף.`]
            : line.touches.length === 1 ? [`${name} ${was} ${extreme}, מתאריך ${first}.`]
              : [
                `${ceiling ? 'עליות' : 'ירידות'} נעצרו שם ${line.touches.length === 2 ? 'פעמיים' : `${line.touches.length} פעמים`}, בין ${first} ל-${last}, ובמשך ${monthsInHebrew(line.held)} לא הייתה סגירה ${beyond}.`,
                ...(line.yearExtreme ? [`${name} ${was} גם ${extreme}.`] : []),
              ];
          if (event.kind === 'near') facts.push(`סגירה ${beyond} תהיה ${ceiling ? 'פריצה' : 'שבירה'}.`);
          else if (event.volume !== null) {
            facts.push(event.volume >= STRONG_VOLUME ? `נפח המסחר באותו יום היה פי ${isolate(event.volume.toFixed(1))} מהממוצע.`
              : `נפח המסחר באותו יום לא היה חריג, אבל ה${ceiling ? 'עלייה' : 'ירידה'} הייתה חדה.`);
          }
          return facts.join(' ');
        },
      },
      parts: {
        definition: 'מה זה', calculation: 'איך מחשבים', howToRead: 'איך קוראים את זה',
        watchFor: 'למה לשים לב', ourRule: 'הכלל שלפיו זה מצויר כאן',
      },
    },
    // Workstream F: the AI opinion.
    opinion: {
      title: 'מה ישנה את התמונה',
      intro: isolateLatin('AI קורא את המספרים שבעמוד הזה ואומר מה ישנה את התמונה שמעל הגרף. הוא לא רואה את הגרף ולא חדשות.'),
      ask: isolateLatin('לשאול AI מה ישנה את התמונה'),
      asking: 'קורא את המספרים…',
      askAgain: 'לשאול שוב',
      writtenBy: (model, time) => `נכתב על ידי ${isolate(model)} לפי המספרים שבעמוד הזה (${time}). לא המלצה.`,
      noKey: `כדי לקבל תשובה צריך להוסיף מפתח לקובץ ההגדרות.${settingLine('GEMINI_API_KEY')}`,
      failed: 'לא ניתן היה לטעון את התשובה. אפשר לנסות שוב.',
    },
  },
};

export const MESSAGES: Record<Lang, Messages> = { en, he };
