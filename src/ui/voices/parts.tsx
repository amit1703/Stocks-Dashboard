import type { JSX } from 'react';
import { isolateLatin } from '@/src/i18n/bidi';
import { formatDate, formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { Mood, Text, VideoLink } from '@/src/voices/types';

export const MOOD_COLOR: Record<Mood, string> = { bullish: 'text-pos', bearish: 'text-neg', mixed: 'text-warn', none: 'text-muted' };

export type Names = Record<string, Text>;

/** The words in the language of the page. While there is no Hebrew yet, the English stands in its place. */
export function Said({ text }: { text: Text }): JSX.Element {
  const lang = useLang();
  if (lang === 'he') return text.he ? <>{isolateLatin(text.he)}</> : <bdi lang="en">{text.en}</bdi>;
  return <>{text.en}</>;
}

/** Who said it and when, as a link to the video. One that was added by hand can be old, so its year is written too. */
export function Credit({ link, names }: { link: VideoLink; names: Names }): JSX.Element {
  const lang = useLang();
  const t = useMessages().voices;
  const name = names[link.personId]?.[lang] ?? '';
  return (
    <a
      href={link.url} title={link.title} aria-label={t.watch(name, link.title)} target="_blank" rel="noopener noreferrer"
      className="inline-block text-sm text-muted underline decoration-panel-border underline-offset-4 hover:text-text"
    >
      <bdi>{name}</bdi>, {link.kept ? formatDate(link.publishedAt, lang) : formatDay(link.publishedAt, lang)}
    </a>
  );
}
