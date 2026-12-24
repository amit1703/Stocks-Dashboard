'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type JSX } from 'react';
import { translateFiling } from '@/src/i18n/filings';
import type { Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { translateNote } from '@/src/i18n/notes';
import type { NewsFeed, NewsLink, NewsStory } from '@/src/news/types';
import { stockPath } from '@/src/ui/shell/paths';
import { fetchStoredNews, updateNews } from './newsApi';

const FILTERS = [
  { id: 'all', keep: () => true },
  { id: 'stocks', keep: (story: NewsStory) => story.tickers.length > 0 },
  { id: 'macro', keep: (story: NewsStory) => story.topics.includes('macro') || story.topics.includes('policy') },
  { id: 'ai', keep: (story: NewsStory) => story.topics.includes('ai') },
] as const;
type FilterId = (typeof FILTERS)[number]['id'];

const SHORT = 10;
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

function Story({ story }: { story: NewsStory }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const translated = lang === 'he' && isFiling(story);
  return (
    <li className="py-4">
      {/* Headlines stay in English as published, so they keep their own direction on a Hebrew page. */}
      <a
        href={story.url} {...external} dir={translated ? 'rtl' : 'ltr'}
        className="line-clamp-3 font-serif text-lg leading-snug hover:underline rtl:text-right"
      >
        {isFiling(story) ? translateFiling(story.title, lang) : story.title}
      </a>
      {story.summary && <p dir="ltr" className="mt-1 line-clamp-2 text-sm text-muted rtl:text-right">{story.summary}</p>}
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

function Section({ title, stories }: { title: string; stories: NewsStory[] }): JSX.Element | null {
  const t = useMessages();
  const [open, setOpen] = useState(false);
  if (stories.length === 0) return null;
  return (
    <section aria-label={title} className="mt-6">
      <h3 className="border-b border-panel-border pb-2 text-sm text-muted">{title} ({stories.length})</h3>
      <ul className="divide-y divide-panel-border">
        {(open ? stories : stories.slice(0, SHORT)).map((story) => <Story key={story.id} story={story} />)}
      </ul>
      {stories.length > SHORT && (
        <button type="button" onClick={() => setOpen(!open)} className="cursor-pointer py-2 text-sm text-muted underline hover:text-text">
          {open ? t.showFewer : t.showMore(stories.length - SHORT)}
        </button>
      )}
    </section>
  );
}

export function NewsPanel(): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const [feed, setFeed] = useState<NewsFeed | null>(null);
  const [filter, setFilter] = useState<FilterId>('all');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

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

  const { keep } = FILTERS.find(({ id }) => id === filter)!;
  const stories = feed?.stories.filter(keep) ?? [];
  const filings = filter === 'all' || filter === 'stocks' ? feed?.filings ?? [] : [];
  const problems = feed?.sources.filter((source) => !source.ok) ?? [];
  const empty = feed && !loading && stories.length === 0 && filings.length === 0;

  return (
    <section aria-labelledby="news-heading">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="news-heading" className="font-serif text-4xl font-medium sm:text-5xl">{t.news}</h2>
        <p className="flex items-center gap-4 text-sm text-muted">
          {feed?.updatedAt && <span>{t.newsUpdated(when(feed.updatedAt, lang))}</span>}
          <button
            type="button" disabled={loading} onClick={() => update(true)}
            className="min-h-10 cursor-pointer border border-panel-border px-4 text-text hover:border-rule disabled:cursor-default disabled:text-muted"
          >
            {loading ? t.updating : t.refresh}
          </button>
        </p>
      </div>
      <p className="mt-2 max-w-[60ch] text-muted">{t.newsIntro}</p>

      <div className="mt-8 border-t-2 border-rule pt-3">
        <div role="group" aria-label={t.newsAbout} className="flex flex-wrap gap-x-6">
          {FILTERS.map(({ id }) => (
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
        {/* A new filter starts with short lists again. */}
        <div key={filter}>
          <Section title={t.newsNew} stories={stories.filter((story) => story.isNew)} />
          <Section title={feed?.newSince ? t.newsEarlier : t.newsLatest} stories={stories.filter((story) => !story.isNew)} />
          <Section title={t.newsFilings} stories={filings} />
        </div>
        {problems.length > 0 && (
          <ul className="mt-6 text-sm text-muted">
            {problems.map(({ source, note }) => <li key={source}>{t.newsSources[source]}: {note && translateNote(note, lang)}</li>)}
          </ul>
        )}
      </div>
    </section>
  );
}
