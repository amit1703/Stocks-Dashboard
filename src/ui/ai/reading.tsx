import type { JSX } from 'react';
import { isolateLatin } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';

const TIME: Record<Lang, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  he: new Intl.DateTimeFormat('he-IL', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
};
export const writtenAt = (iso: string, lang: Lang): string => TIME[lang].format(new Date(iso));

export type Answer<T> = { reading: T } | { problem: 'no_gemini_key' | 'failed' } | { message: string };

/** Asks the server for a text by the AI. */
export async function askForReading<T>(url: string, lang: Lang): Promise<Answer<T>> {
  try {
    const response = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang }),
    });
    const body = await response.json();
    if (response.ok) return { reading: body };
    if (body.error === 'no_gemini_key') return { problem: 'no_gemini_key' };
    return typeof body.message === 'string' ? { message: body.message } : { problem: 'failed' };
  } catch {
    return { problem: 'failed' };
  }
}

/** Text of the model. Its direction follows its own language, since a sample can be in English on a Hebrew page too. */
export function Prose({ children, className }: { children: string; className?: string }): JSX.Element {
  // Not dir="auto": that goes by the first letter, and a Hebrew sentence can start with CCI.
  const hebrew = /[א-ת]/.test(children);
  return <p dir={hebrew ? 'rtl' : 'ltr'} className={className}>{hebrew ? isolateLatin(children) : children}</p>;
}

export const LEAD_TEXT = 'max-w-[52rem] text-2xl leading-snug font-medium tracking-tight sm:text-[2rem] sm:leading-[1.3]';
export const ASK_BUTTON = 'mt-5 cursor-pointer rounded-[10px] border border-line px-4 py-2 text-sm font-medium hover:border-faint disabled:cursor-default disabled:opacity-50';
