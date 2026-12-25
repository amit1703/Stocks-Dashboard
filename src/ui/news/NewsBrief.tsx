'use client';

import Link from 'next/link';
import type { JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { newsPath } from '@/src/ui/shell/paths';
import { NewsSummary } from './NewsSummary';
import { Story, when } from './Story';
import { useNews } from './useNews';
import { useNewsAi } from './useNewsAi';

const HEADLINES = 5;

/** The news on the home page: the summary and the first headlines. Everything else is on the news page. */
export function NewsBrief(): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const { feed, loading, failed } = useNews();
  const { ai, summarizing } = useNewsAi(lang, loading);
  const all = feed?.stories ?? [];
  const stories = [...all.filter((story) => story.isNew), ...all.filter((story) => !story.isNew)].slice(0, HEADLINES);
  return (
    <section aria-labelledby="news-heading">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="news-heading" className="text-4xl font-semibold tracking-tight sm:text-5xl">{t.news}</h2>
        <Link href={newsPath()} className="inline-block py-2 underline">{t.newsAll}</Link>
      </div>
      {failed && <p role="alert" className="py-4 text-warn">{t.newsFailed}</p>}
      {!feed && !failed && <p className="py-6 text-muted">{t.loading}</p>}
      {feed && !loading && stories.length === 0 && <p className="py-6 text-lg">{t.newsEmpty}</p>}
      {ai?.enabled && stories.length > 0 && (
        <NewsSummary
          heading="h3"
          points={ai.summary?.categories.all} writing={summarizing && !ai.summary}
          madeAt={ai.summary ? when(ai.summary.madeAt, lang) : undefined}
        />
      )}
      <ul className="mt-4">
        {stories.map((story) => <Story key={story.id} story={story} translation={ai?.translations[story.id]} />)}
      </ul>
      {stories.some((story) => ai?.translations[story.id]) && <p className="mt-2 text-sm text-muted">{t.newsTranslated}</p>}
    </section>
  );
}
