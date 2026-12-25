'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type JSX } from 'react';
import { isolateLatin } from '@/src/i18n/bidi';
import { translateFiling } from '@/src/i18n/filings';
import type { Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { translateNote } from '@/src/i18n/notes';
import { CATEGORIES } from '@/src/news/categories';
import type { NewsAi, NewsCategory, NewsFeed, NewsLink, NewsStory } from '@/src/news/types';
import { newsPath, stockPath } from '@/src/ui/shell/paths';
import { fetchStoredNews, updateNews } from './newsApi';
import { NewsSummary } from './NewsSummary';
import { useNewsAi } from './useNewsAi';

const SHORT = 10;
const BESIDE_WATCHLIST = 5;
const TIME = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const DAY: Record<Lang, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }),
  he: new Intl.DateTimeFormat('he-IL', { month: 'short', day: 'numeric' }),
};

function when(iso: string, lang: Lang, now = new Date()): string {
  const date = new Date(iso);
  return date.toDateString() === now.toDateString() ? TIME.format(date) : `${DAY[lang].format(date)}, ${TIME.format(date)}`;
}

const isFiling = (link: NewsLink) => link.publisher === 'SEC';

const external = { target: '_blank', rel: 'noopener noreferrer' };

type Translations = NewsAi['translations'];

function Story({ story, translation }: { story: NewsStory; translation?: Translations[string] }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const translated = translation !== undefined || (lang === 'he' && isFiling(story));
  const summary = translation ? isolateLatin(translation.summary) : story.summary;
  const dir = translated ? 'rtl' : 'ltr';
  return (
    <li className="py-4">
      {/* A headline without a translation stays in English as published, so it keeps its own direction on a Hebrew page. */}
      <a
        href={story.url} {...external} dir={dir} title={translation && story.title}
        className="line-clamp-3 text-lg leading-snug font-medium hover:underline rtl:text-right"
      >
        {translation ? isolateLatin(translation.title) : isFiling(story) ? translateFiling(story.title, lang) : story.title}
      </a>
      {summary && <p dir={dir} className="mt-1 line-clamp-2 text-sm text-muted rtl:text-right">{summary}</p>}
      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        {story.tickers.map((ticker) => (
          <Link key={ticker} href={stockPath(ticker)} className="font-medium text-text hover:underline">{ticker}</Link>
        ))}
        <Ltr>{story.publisher}</Ltr>
        <time dateTime={story.publishedAt}>{when(story.publishedAt, lang)}</time>
      </p>
      {story.others.length > 0 && (
        <details className="mt-1 text-sm text-muted">
          <summary className="cursor-pointer hover:text-text">{t.newsAlsoIn(story.others.length)}</summary>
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

/** moreHref: the page with the rest of the stories. Without it they open in place. */
function Section({ title, stories, translations, moreHref }: {
  title: string; stories: NewsStory[]; translations: Translations; moreHref?: string;
}): JSX.Element | null {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  if (stories.length === 0) return null;
  const limit = moreHref ? BESIDE_WATCHLIST : SHORT;
  const more = 'cursor-pointer py-2 text-sm text-muted underline hover:text-text';
  return (
    <section aria-label={title} className="mt-8">
      <h3 className="pb-1 text-sm font-medium tracking-wide text-muted uppercase">{title} ({stories.length})</h3>
      <ul>
        {(open ? stories : stories.slice(0, limit)).map((story) => <Story key={story.id} story={story} translation={translations[story.id]} />)}
      </ul>
      {stories.length > limit && (moreHref
        ? <Link href={moreHref} className={`inline-block ${more}`}>{t.showMore(stories.length - limit)}</Link>
        : (
          <button type="button" onClick={() => setOpen(!open)} className={more}>
            {open ? t.showFewer : t.showMore(stories.length - limit)}
          </button>
        ))}
    </section>
  );
}

/** The news on its own page, or, with `beside`, a shorter list beside the watchlist that leads to that page. */
export function NewsPanel({ beside = false, initialFilter = 'all' }: { beside?: boolean; initialFilter?: NewsCategory }): JSX.Element {
  const Heading = beside ? 'h2' : 'h1';
  const lang = useLang();
  const t = useMessages();
  const [feed, setFeed] = useState<NewsFeed | null>(null);
  const [filter, setFilter] = useState<NewsCategory>(initialFilter);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [original, setOriginal] = useState(false);
  const started = useRef(false);
  const { ai, summarizing, translating } = useNewsAi(lang, loading);

  function update(force: boolean) {
    setLoading(true);
    setFailed(false);
    return updateNews(force).then(setFeed, () => setFailed(true)).finally(() => setLoading(false));
  }

  useEffect(() => {
    if (started.current) return; // React runs effects twice in development
    started.current = true;
    // What is stored shows at once, while the update runs.
    fetchStoredNews().then((stored) => setFeed((current) => current ?? stored), () => {});
    void update(false);
  }, []);

  const { keep } = CATEGORIES.find(({ id }) => id === filter)!;
  const stories = feed?.stories.filter(keep) ?? [];
  const filings = filter === 'all' || filter === 'stocks' ? feed?.filings ?? [] : [];
  const problems = feed?.sources.filter((source) => !source.ok) ?? [];
  const hasTranslations = feed?.stories.some((story) => ai?.translations[story.id]) ?? false;
  const translations = original ? {} : ai?.translations ?? {};
  const moreHref = beside ? newsPath(filter) : undefined;
  const empty = feed && !loading && stories.length === 0 && filings.length === 0;

  return (
    <section aria-labelledby="news-heading">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <Heading id="news-heading" className="text-4xl font-semibold tracking-tight sm:text-5xl">{t.news}</Heading>
        <p className="flex items-center gap-4 text-sm text-muted">
          {feed?.updatedAt && <span>{t.newsUpdated(when(feed.updatedAt, lang))}</span>}
          <button
            type="button" disabled={loading} onClick={() => update(true)}
            className="min-h-10 cursor-pointer rounded-full bg-panel px-5 text-text hover:bg-panel-border disabled:cursor-default disabled:text-muted"
          >
            {loading ? t.updating : t.refresh}
          </button>
        </p>
      </div>
      <p className="mt-2 max-w-[60ch] text-muted">{t.newsIntro}</p>
      {moreHref && <p className="mt-2"><Link href={moreHref} className="inline-block py-1 underline">{t.newsAll}</Link></p>}

      <div className="mt-8">
        <div role="group" aria-label={t.newsAbout} className="flex flex-wrap gap-x-6">
          {CATEGORIES.map(({ id }) => (
            <button
              key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
              className={`min-h-10 cursor-pointer border-b-2 ${filter === id ? 'border-text font-medium' : 'border-transparent text-muted hover:text-text'}`}
            >
              {t.newsFilters[id]}
            </button>
          ))}
        </div>
        {failed && <p role="alert" className="py-4 text-warn">{t.newsFailed}</p>}
        {!feed && !failed && <p className="py-6 text-muted">{t.loading}</p>}
        {empty && <p className="py-6 text-lg">{t.newsEmpty}</p>}
        {ai?.enabled && stories.length > 0 && (
          <NewsSummary
            points={ai.summary?.categories[filter]} writing={summarizing && !ai.summary}
            madeAt={ai.summary ? when(ai.summary.madeAt, lang) : undefined}
          />
        )}
        {translating && <p role="status" className="mt-4 text-sm text-muted">{t.newsTranslating}</p>}
        {hasTranslations && (
          <p className="mt-4 text-sm text-muted">
            {t.newsTranslated}{' '}
            <button type="button" onClick={() => setOriginal(!original)} className="cursor-pointer underline hover:text-text">
              {original ? t.newsShowTranslation : t.newsShowOriginal}
            </button>
          </p>
        )}
        {/* A new filter starts with short lists again. */}
        <div key={filter}>
          <Section translations={translations} moreHref={moreHref} title={t.newsNew} stories={stories.filter((story) => story.isNew)} />
          <Section translations={translations} moreHref={moreHref} title={feed?.newSince ? t.newsEarlier : t.newsLatest} stories={stories.filter((story) => !story.isNew)} />
          <Section translations={translations} moreHref={moreHref} title={t.newsFilings} stories={filings} />
        </div>
        {(problems.length > 0 || ai?.note) && (
          <ul className="mt-6 text-sm text-muted">
            {ai?.note && <li>{translateNote(ai.note, lang)}</li>}
            {problems.map(({ source, note }) => <li key={source}>{t.newsSources[source]}: {note && translateNote(note, lang)}</li>)}
          </ul>
        )}
      </div>
    </section>
  );
}
