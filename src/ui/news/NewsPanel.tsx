'use client';

import { useEffect, useState, type JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { CATEGORIES } from '@/src/news/categories';
import type { NewsAiPart, NewsCategory, NewsStory } from '@/src/news/types';
import { AiNote } from '@/src/ui/ai/AiNote';
import { LoadingRows, LoadingTitle } from '@/src/ui/shell/LoadingRows';
import { LABEL, TITLE } from '@/src/ui/shell/type';
import { MarketMood } from './MarketMood';
import { NewsSummary } from './NewsSummary';
import { Story, untranslatedReason, when, type Translations, type Untranslated } from './Story';
import { useNews } from './useNews';
import { useNewsAi } from './useNewsAi';

const SHORT = 10;
const MORE = 20;

interface SectionProps {
  title: string; stories: NewsStory[]; translations: Translations;
  reasonOf: (story: NewsStory) => Untranslated | undefined;
  /** Asks for the translation of headlines that are on the screen. */
  translateShown?: (ids: string[]) => void;
}

function Section({ title, stories, translations, reasonOf, translateShown }: SectionProps): JSX.Element | null {
  const t = useMessages();
  const [shown, setShown] = useState(SHORT);
  const left = stories.length - shown;
  const waiting = JSON.stringify(stories.slice(0, shown).filter((story) => reasonOf(story) === 'waiting').map(({ id }) => id));
  useEffect(() => {
    const ids = JSON.parse(waiting) as string[];
    if (ids.length > 0) translateShown?.(ids);
  }, [waiting, translateShown]);
  if (stories.length === 0) return null;
  return (
    <section aria-label={title} className="mt-10">
      <h2 className={`pb-3 ${LABEL}`}>{title} ({stories.length})</h2>
      <ul className="divide-y divide-line border-y border-line">
        {stories.slice(0, shown).map((story) => <Story key={story.id} story={story} translation={translations[story.id]} untranslated={reasonOf(story)} />)}
      </ul>
      {stories.length > SHORT && (
        <button type="button" onClick={() => setShown(left > 0 ? shown + MORE : SHORT)} className="mt-1 cursor-pointer py-2 text-sm text-muted hover:text-text">
          {left > 0 ? t.showMore(Math.min(left, MORE)) : t.showFewer}
        </button>
      )}
    </section>
  );
}

/** Where something of the AI is missing, why, and a button that tries again at once. */
function Failure({ text, reason, onRetry }: { text: string; reason?: string; onRetry: () => void }): JSX.Element {
  const t = useMessages();
  return (
    <div role="status" className="mt-4 text-sm whitespace-pre-line text-warn">
      {text}{reason && <> <AiNote note={reason} /></>}{' '}
      <button type="button" onClick={onRetry} className="cursor-pointer text-muted underline underline-offset-2 hover:text-text">{t.newsTryAgain}</button>
    </div>
  );
}

/** All the news, with filters. */
export function NewsPanel({ initialFilter = 'all' }: { initialFilter?: NewsCategory }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const [filter, setFilter] = useState<NewsCategory>(initialFilter);
  const [original, setOriginal] = useState(false);
  const { feed, loading, failed, refresh } = useNews();
  const { ai, summarizing, translating, broken, retry, translateShown } = useNewsAi(lang, loading);

  const { keep } = CATEGORIES.find(({ id }) => id === filter)!;
  const stories = feed?.stories.filter(keep) ?? [];
  const filings = filter === 'all' || filter === 'stocks' ? feed?.filings ?? [] : [];
  const problems = feed?.sources.filter((source) => !source.ok) ?? [];
  const hasTranslations = feed?.stories.some((story) => ai?.translations[story.id]) ?? false;
  const translations = original ? {} : ai?.translations ?? {};
  const empty = feed && !loading && stories.length === 0 && filings.length === 0;

  const points = ai?.enabled && stories.length > 0 ? ai.summary?.categories[filter] : undefined;
  const isWriting = Boolean(ai?.enabled && stories.length > 0 && summarizing && !ai.summary);
  const problemOf = (part: NewsAiPart, busy: boolean) => (busy || loading ? undefined : ai?.failed?.[part]);
  const summaryProblem = problemOf('summary', summarizing);
  const headlinesProblem = problemOf('headlines', translating);
  const reasonOf = (story: NewsStory) => (original ? undefined : untranslatedReason(story, lang, ai?.enabled ? ai : null, !broken && !ai?.failed?.headlines));
  const list = { translations, reasonOf, translateShown };
  const fresh = stories.filter((story) => story.isNew);

  return (
    <section aria-labelledby="news-heading">
      {/* The name of the screen is small, and the largest words say what happened: the summary, or how much is new. */}
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-6">
        <p className={`flex flex-wrap gap-x-1.5 ${LABEL}`}>
          <span role="heading" aria-level={1} id="news-heading">{t.news}</span>
          {feed?.updatedAt && <span className="font-normal tracking-normal"><span aria-hidden="true">· </span>{t.newsUpdated(when(feed.updatedAt, lang))}</span>}
        </p>
        <button type="button" disabled={loading} onClick={refresh} className="min-h-10 cursor-pointer text-sm text-muted hover:text-text disabled:cursor-default disabled:text-faint">
          {loading ? t.updating : t.refresh}
        </button>
      </div>
      <div className="relative mt-1.5 min-h-12">
        {!points && !isWriting && (!feed || loading) && !failed && <LoadingTitle />}
        {points || isWriting ? (
          <NewsSummary points={points} writing={isWriting} madeAt={ai?.summary ? when(ai.summary.madeAt, lang) : undefined} />
        ) : feed && !loading && (
          <p className={`${TITLE} lg:text-[48px]`}>{empty ? t.newsEmpty : t.newsCount(feed.newSince ? fresh.length : stories.length, Boolean(feed.newSince))}</p>
        )}
        {summaryProblem && <Failure text={ai?.summary ? t.newsSummaryOld : t.newsSummaryFailed} reason={summaryProblem} onRetry={retry} />}
        {broken && !loading && <Failure text={t.newsAiBroken} onRetry={retry} />}
      </div>
      {filter === 'all' && <MarketMood updatedAt={feed?.updatedAt} />}

      <div className="mt-8 md:mt-10">
        <div role="group" aria-label={t.newsAbout} className="flex flex-wrap gap-x-7 border-b border-line">
          {CATEGORIES.map(({ id }) => (
            <button
              key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
              className={`-mb-px min-h-11 cursor-pointer border-b-[1.5px] text-[15px] ${filter === id ? 'border-text font-semibold' : 'border-transparent text-muted hover:text-text'}`}
            >
              {t.newsFilters[id]}
            </button>
          ))}
        </div>
        {failed && <p role="alert" className="py-4 text-warn">{t.newsFailed}</p>}
        {!feed && !failed && <><p className="sr-only">{t.loading}</p><LoadingRows rows={4} className="mt-4" /></>}
        {translating && <p role="status" className="mt-4 text-sm text-muted">{t.newsTranslating}</p>}
        {headlinesProblem && lang === 'he' && <Failure text={t.newsTranslateFailed} reason={headlinesProblem} onRetry={retry} />}
        {hasTranslations && (
          <p className="mt-4 text-sm text-muted">
            {t.newsTranslated}{' '}
            <button type="button" onClick={() => setOriginal(!original)} className="cursor-pointer underline underline-offset-2 hover:text-text">
              {original ? t.newsShowTranslation : t.newsShowOriginal}
            </button>
          </p>
        )}
        {/* A new filter starts with short lists again. */}
        <div key={filter}>
          <Section {...list} title={t.newsNew} stories={fresh} />
          <Section {...list} title={feed?.newSince ? t.newsEarlier : t.newsLatest} stories={stories.filter((story) => !story.isNew)} />
          <Section {...list} title={t.newsFilings} stories={filings} />
        </div>
        {(problems.length > 0 || ai?.note) && (
          <ul className="mt-8 space-y-2 text-[13px] whitespace-pre-line text-faint">
            {ai?.note && <li>{translateNote(ai.note, lang)}</li>}
            {problems.map(({ source, note }) => <li key={source}>{t.newsSources[source]}: {note && translateNote(note, lang)}</li>)}
          </ul>
        )}
      </div>
    </section>
  );
}
