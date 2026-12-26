import english from '@/content/glossary.json';
import hebrew from '@/content/he/glossary.json';
import { isolateLatin } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';

export interface GlossaryItem {
  id: string; term: string; short: string; long: string;
  /** For a Hebrew entry: the English abbreviation that reports and other sites use. Only the glossary shows it. */
  abbreviation?: string;
}

const GLOSSARY: Record<Lang, GlossaryItem[]> = {
  en: english,
  he: hebrew.map(({ id, term, short, long, abbreviation }) => ({
    id, term, short: isolateLatin(short), long: isolateLatin(long), ...(abbreviation && { abbreviation }),
  })),
};

// The terms of the Technical screen, and those of the news and the investors. All others belong to the reports of the companies.
const TECHNICAL = new Set([
  'sma', 'ema', 'average-200', 'vwap', 'anchored-vwap', 'volume-profile', 'cci', 'overbought', 'oversold', 'momentum', 'atr', 'support', 'resistance',
  'price-level', 'breakout', 'breakdown', 'trend-line', 'price-trend', 'channel', 'pivot', 'candle', 'volume', 'unusual-volume', 'range-52w',
]);
const MARKET = new Set(['sp500', 'nasdaq', 'vix', 'fear-greed', 'aaii', 'bullish', 'bearish', 'macro', 'insider', 'form-4', 'planned-sale', '13f']);

export type GlossaryPart = 'fundamentals' | 'technical' | 'market';
export const partOf = (id: string): GlossaryPart => (TECHNICAL.has(id) ? 'technical' : MARKET.has(id) ? 'market' : 'fundamentals');

export const getGlossary = (lang: Lang): GlossaryItem[] => GLOSSARY[lang];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function matcher(forms: [form: string, id: string][], build: (alternatives: string) => string) {
  const ids = new Map(forms.map(([form, id]) => [form.toLowerCase(), id]));
  // Longest first, so that "Free cash flow" and "P/FCF" win over the shorter terms inside them.
  const alternatives = [...ids.keys()].sort((a, b) => b.length - a.length).map(escape).join('|');
  return { ids, pattern: new RegExp(build(alternatives), 'gi') };
}

const MATCHERS = {
  en: matcher(english.map((g) => [g.term, g.id]), (terms) => `(?<![\\w/&])(${terms})s?(?![\\w/&])`),
  // A Hebrew word carries its prefixes with it: "מההכנסות" is "from the revenue".
  he: matcher(hebrew.flatMap((g) => g.match.map((form): [string, string] => [form, g.id])),
    (terms) => `(?<![\\w/&א-ת])[והבלכמש]{0,3}(${terms})(?![\\w/&א-ת])`),
};

/** The first occurrence of each glossary term in the text, in order. */
export function findTerms(text: string, lang: Lang): { start: number; end: number; id: string }[] {
  const { ids, pattern } = MATCHERS[lang];
  const seen = new Set<string>();
  return [...text.matchAll(pattern)].flatMap((match) => {
    const id = ids.get(match[1].toLowerCase())!;
    if (seen.has(id)) return [];
    seen.add(id);
    return [{ start: match.index, end: match.index + match[0].length, id }];
  });
}
