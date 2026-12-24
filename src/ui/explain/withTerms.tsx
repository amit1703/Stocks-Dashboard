import type { ReactNode } from 'react';
import { findTerms } from '@/src/explain/terms';
import type { Lang } from '@/src/i18n/lang';
import { Term } from './Term';

/** Wraps the first occurrence of each glossary term in a Term. */
export function withTerms(text: string, lang: Lang = 'en'): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const { start, end, id } of findTerms(text, lang)) {
    parts.push(text.slice(last, start), <Term key={id} id={id}>{text.slice(start, end)}</Term>);
    last = end;
  }
  parts.push(text.slice(last));
  return parts;
}
