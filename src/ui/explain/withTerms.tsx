import type { ReactNode } from 'react';
import { findTerms } from '@/src/explain/terms';
import type { Lang } from '@/src/i18n/lang';
import { Term } from './Term';

/** Wraps the first occurrence of each glossary term in a Term. */
export function withTerms(text: string, lang: Lang = 'en'): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const { start, end, id } of findTerms(text, lang)) {
    // A bracket or a full stop stays on the line of its term.
    const before = text.slice(last, start).match(/[(\[“"]+$/)?.[0] ?? '';
    const after = text.slice(end).match(/^[)\]”".,;:!?]+/)?.[0] ?? '';
    const term = <Term key={id} id={id}>{text.slice(start, end)}</Term>;
    parts.push(text.slice(last, start - before.length),
      before || after ? <span key={id} className="whitespace-nowrap">{before}{term}{after}</span> : term);
    last = end + after.length;
  }
  parts.push(text.slice(last));
  return parts;
}
