import type { NewsTopic } from './types';

// 'Fed', 'AI' and 'Congress' are matched with their capitals, because 'fed' and 'ai' are also parts of ordinary text.
const PATTERNS: [NewsTopic, RegExp[]][] = [
  ['macro', [
    /\b(federal reserve|fomc|interest rates?|rate (cut|hike)s?|inflation|consumer prices?|jobs report|payrolls?|unemployment|jobless|recession|treasury yields?|bond yields?|tariffs?|stock market|wall street|s&p 500|nasdaq|dow jones|oil prices?)\b/i,
    /\b(Fed|CPI|PPI|PCE|GDP)\b/,
  ]],
  ['policy', [
    /\b(trump|white house|tariffs?|sanctions?|export (controls?|bans?|curbs?|bill)|chip export|trade (war|deal|talks)|china|chinese|taiwan|iran|israel|russia|ukraine|ceasefire|opec|supreme court|antitrust)\b/i,
    /\b(Congress|Senate|[Ww]ar)\b/,
  ]],
  ['ai', [
    /\b(artificial intelligence|openai|anthropic|chatgpt|nvidia|data cent(er|re)s?|gpus?|chips?|chipmakers?|semiconductors?|hyperscalers?|neoclouds?)\b/i,
    /\bA\.?I\b/,
  ]],
];

export function topicsOf(text: string): NewsTopic[] {
  return PATTERNS.filter(([, patterns]) => patterns.some((pattern) => pattern.test(text))).map(([topic]) => topic);
}

// What a title says when it is about the whole market. 'Nasdaq: NVDA' only names the exchange of one stock.
const MARKET = [
  /\b(stock markets?|wall street|s&p 500|dow jones|(equity|stock|major) (index(es)?|indices)|fear gauge|santa(?: claus)? rally|bond markets?|treasury yields?|bond yields?|treasurys)\b/i,
  /\bnasdaq\b(?! ?:)/i,
  /\b(VIX|Dow)\b/,
  /(^|[:,] |\b(u\.?s\.?|global|asian|european|tech|chip) )(stocks|equities|futures) (\w+ )?(climb|rise|rose|gain|jump|surge|rall(y|ied)|soar|edge|end|close|fall|fell|drop|slip|slide|sink|tumble|plunge|retreat|swing|waver|steady|mixed|open)(s|ed)?\b/i,
];
export const isAboutMarket = (title: string): boolean => MARKET.some((pattern) => pattern.test(title));

const GENERIC = new Set(['the', 'american', 'united', 'general', 'first', 'international', 'advanced', 'applied', 'global', 'national']);

/** Whether a text names the company: its ticker in capitals, or the word its name starts with. */
export function namesCompany(text: string, ticker: string, name: string): boolean {
  const escape = (word: string) => word.replace(/[^\w]/g, '\\$&');
  // Tickers of one or two letters are also ordinary words, so they count only as (F) or $F.
  const symbol = ticker.length > 2 ? `\\b${escape(ticker)}\\b` : `(\\(|\\$|: ?)${escape(ticker)}\\b`;
  if (new RegExp(symbol).test(text)) return true;
  const words = name.split(/[\s,]+/).filter(Boolean);
  const start = GENERIC.has(words[0]?.toLowerCase() ?? '') ? words.slice(0, 2).join(' ') : words[0] ?? '';
  return start.length > 2 && new RegExp(`\\b${escape(start).replace(/\\?\.com$/i, '')}\\b`, 'i').test(text);
}
