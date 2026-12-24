import type { JSX, ReactNode } from 'react';
import type { Lang } from '@/src/i18n/lang';

// "up 20.4%" and "down 2.6 points", as src/explain/phrases.ts words them. The Hebrew figures arrive inside isolates.
const CHANGES: Record<Lang, { pattern: RegExp; up: string }> = {
  en: { pattern: /\b(up|down) \d[\d.,]*(?:%| points)/g, up: 'up' },
  he: { pattern: /(עלייה|ירידה) של \u2066?\d[\d.,]*%?\u2069?(?: נקודות אחוז)?/g, up: 'עלייה' },
};

/** The sentence about the latest period, with each change in the colour of its direction. */
export function Headline({ text, lang }: { text: string; lang: Lang }): JSX.Element {
  const { pattern, up } = CHANGES[lang];
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    parts.push(
      text.slice(last, match.index),
      <span key={match.index} className={match[1] === up ? 'text-pos' : 'text-neg'}>{match[0]}</span>,
    );
    last = match.index + match[0].length;
  }
  parts.push(text.slice(last));
  return <>{parts}</>;
}
