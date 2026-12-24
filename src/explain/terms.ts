import english from '@/content/glossary.json';
import hebrew from '@/content/he/glossary.json';
import { isolateLatin } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';

export interface GlossaryItem {
  id: string; term: string; short: string; long: string;
  /** The English term, beside a Hebrew one: it is what reports and other sites use. */
  english?: string;
}

const englishTerms = new Map(english.map((g) => [g.id, g.term]));
const GLOSSARY: Record<Lang, GlossaryItem[]> = {
  en: english,
  he: hebrew.map(({ id, term, short, long }) => ({
    id, term, short: isolateLatin(short), long: isolateLatin(long), english: englishTerms.get(id),
  })),
};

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
