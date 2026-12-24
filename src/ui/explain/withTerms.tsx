import type { ReactNode } from 'react';
import glossary from '@/content/glossary.json';
import { Term } from './Term';

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ids = new Map(glossary.map((g) => [g.term.toLowerCase(), g.id]));
// Longest first, so that "Free cash flow" and "P/FCF" win over the shorter terms inside them.
const alternatives = [...ids.keys()].sort((a, b) => b.length - a.length).map(escape).join('|');
const pattern = new RegExp(`(?<![\\w/&])(${alternatives})s?(?![\\w/&])`, 'gi');

/** Wraps the first occurrence of each glossary term in a Term. */
export function withTerms(text: string): ReactNode {
  const parts: ReactNode[] = [];
  const seen = new Set<string>();
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    const id = ids.get(match[1].toLowerCase())!;
    if (seen.has(id)) continue;
    seen.add(id);
    parts.push(text.slice(end, match.index), <Term key={id} id={id}>{match[0]}</Term>);
    end = match.index + match[0].length;
  }
  parts.push(text.slice(end));
  return parts;
}
