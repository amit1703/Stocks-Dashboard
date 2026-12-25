import Link from 'next/link';
import type { JSX } from 'react';
import { isolateLatin } from '@/src/i18n/bidi';
import { translateFiling } from '@/src/i18n/filings';
import { dirOf, type Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import type { NewsAi, NewsLink, NewsStory } from '@/src/news/types';
import { stockPath } from '@/src/ui/shell/paths';

const TIME = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const DAY: Record<Lang, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }),
  he: new Intl.DateTimeFormat('he-IL', { month: 'short', day: 'numeric' }),
};

/** The time of today, and with the day before that. */
export function when(iso: string, lang: Lang, now = new Date()): string {
  const date = new Date(iso);
  return date.toDateString() === now.toDateString() ? TIME.format(date) : `${DAY[lang].format(date)}, ${TIME.format(date)}`;
}

const isFiling = (link: NewsLink) => link.publisher === 'SEC';

const external = { target: '_blank', rel: 'noopener noreferrer' };

export type Translations = NewsAi['translations'];
/** Why a headline is in English on a Hebrew page: its translation is on its way, or it stays as it was published. */
export type Untranslated = 'waiting' | 'english';

/** What is said beside a headline without a translation. Nothing on an English page, or when a failure is already said above the list. */
export function untranslatedReason(story: NewsStory, lang: Lang, ai: Pick<NewsAi, 'translations' | 'english'> | null | undefined, canWait: boolean): Untranslated | undefined {
  if (lang === 'en' || !ai || story.kind === 'filing' || ai.translations[story.id]) return undefined;
  if (ai.english?.includes(story.id)) return 'english';
  return canWait ? 'waiting' : undefined;
}

/** On a wide screen the source and the time stand beside the headline, and not under it. brief: the headline and its source alone, in a narrow column. */
export function Story({ story, translation, untranslated, brief = false }: { story: NewsStory; translation?: Translations[string]; untranslated?: Untranslated; brief?: boolean }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const translated = translation !== undefined || (lang === 'he' && isFiling(story));
  const summary = translation ? isolateLatin(translation.summary) : story.summary;
  const dir = translated ? 'rtl' : 'ltr';
  return (
    // A headline without a translation stays in English as published. The whole story then reads from the left on a Hebrew page.
    <li dir={dir} className={`py-4.5 ${brief ? '' : 'lg:grid lg:grid-cols-[minmax(0,1fr)_14rem] lg:gap-x-12'}`}>
      <div>
        <a
          href={story.url} {...external} dir={dir} title={translation && story.title}
          className="line-clamp-3 text-[19px] leading-snug font-medium hover:underline"
        >
          {translation ? isolateLatin(translation.title) : isFiling(story) ? translateFiling(story.title, lang) : story.title}
        </a>
        {!brief && summary && <p dir={dir} className="mt-1.5 line-clamp-2 text-[15px] text-muted">{summary}</p>}
      </div>
      <p className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted ${brief ? '' : 'lg:mt-1 lg:content-start lg:justify-end'}`}>
        {story.tickers.map((ticker) => (
          <Link key={ticker} href={stockPath(ticker)} className="font-medium text-text hover:underline">{ticker}</Link>
        ))}
        <Ltr>{story.publisher}</Ltr>
        <time dateTime={story.publishedAt} dir={dirOf(lang)}>{when(story.publishedAt, lang)}</time>
        {untranslated && <bdi className="text-faint">{t.newsUntranslated[untranslated]}</bdi>}
      </p>
      {!brief && story.others.length > 0 && (
        <details className="mt-1.5 text-[13px] text-muted">
          <summary className="cursor-pointer hover:text-text"><bdi dir={dirOf(lang)}>{t.newsAlsoIn(story.others.length)}</bdi></summary>
          <ul className="mt-1 space-y-1 ps-4">
            {story.others.map((other) => (
              <li key={other.url}><a href={other.url} {...external} className="hover:underline"><Ltr>{other.publisher}: {other.title}</Ltr></a></li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}
