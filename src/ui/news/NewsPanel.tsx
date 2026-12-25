'use client';

import { useState, type JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { CATEGORIES } from '@/src/news/categories';
import type { NewsCategory, NewsStory } from '@/src/news/types';
import { NewsSummary } from './NewsSummary';
import { Story, when, type Translations } from './Story';
import { useNews } from './useNews';
import { useNewsAi } from './useNewsAi';

const SHORT = 10;
const MORE = 20;

function Section({ title, stories, translations }: { title: string; stories: NewsStory[]; translations: Translations }): JSX.Element | null {
  const t = useMessages();
  const [shown, setShown] = useState(SHORT);
  const left = stories.length - shown;
  if (stories.length === 0) return null;
  return (
    <section aria-label={title} className="mt-8">
      <h2 className="pb-1 text-sm font-medium tracking-wide text-muted uppercase">{title} ({stories.length})</h2>
      {/* Not wider than a line is read, which also keeps Hebrew and English stories near each other. */}
      <ul className="max-w-[52rem]">
        {stories.slice(0, shown).map((story) => <Story key={story.id} story={story} translation={translations[story.id]} />)}
      </ul>
      {stories.length > SHORT && (
        <button type="button" onClick={() => setShown(left > 0 ? shown + MORE : SHORT)} className="cursor-pointer py-2 text-sm text-muted underline hover:text-text">
          {left > 0 ? t.showMore(Math.min(left, MORE)) : t.showFewer}
        </button>
      )}
    </section>
  );
}

/** All the news, with filters. */
export function NewsPanel({ initialFilter = 'all' }: { initialFilter?: NewsCategory }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const [filter, setFilter] = useState<NewsCategory>(initialFilter);
  const [original, setOriginal] = useState(false);
  const { feed, loading, failed, refresh } = useNews();
  const { ai, summarizing, translating } = useNewsAi(lang, loading);

  const { keep } = CATEGORIES.find(({ id }) => id === filter)!;
  const stories = feed?.stories.filter(keep) ?? [];
  const filings = filter === 'all' || filter === 'stocks' ? feed?.filings ?? [] : [];
  const problems = feed?.sources.filter((source) => !source.ok) ?? [];
  const hasTranslations = feed?.stories.some((story) => ai?.translations[story.id]) ?? false;
  const translations = original ? {} : ai?.translations ?? {};
  const empty = feed && !loading && stories.length === 0 && filings.length === 0;

  return (
    <section aria-labelledby="news-heading">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 id="news-heading" className="text-4xl font-semibold tracking-tight sm:text-5xl">{t.news}</h1>
        <p className="flex items-center gap-4 text-sm text-muted">
          {feed?.updatedAt && <span>{t.newsUpdated(when(feed.updatedAt, lang))}</span>}
          <button
            type="button" disabled={loading} onClick={refresh}
            className="min-h-10 cursor-pointer rounded-full bg-panel px-5 text-text hover:bg-panel-border disabled:cursor-default disabled:text-muted"
          >
            {loading ? t.updating : t.refresh}
          </button>
        </p>
      </div>
      <p className="mt-2 max-w-[60ch] text-muted">{t.newsIntro}</p>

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
          <Section translations={translations} title={t.newsNew} stories={stories.filter((story) => story.isNew)} />
          <Section translations={translations} title={feed?.newSince ? t.newsEarlier : t.newsLatest} stories={stories.filter((story) => !story.isNew)} />
          <Section translations={translations} title={t.newsFilings} stories={filings} />
        </div>
        {(problems.length > 0 || ai?.note) && (
          <ul className="mt-6 space-y-2 text-sm whitespace-pre-line text-muted">
            {ai?.note && <li>{translateNote(ai.note, lang)}</li>}
            {problems.map(({ source, note }) => <li key={source}>{t.newsSources[source]}: {note && translateNote(note, lang)}</li>)}
          </ul>
        )}
      </div>
    </section>
  );
}
