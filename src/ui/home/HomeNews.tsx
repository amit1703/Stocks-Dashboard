'use client';

import { useEffect, useState, type JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { NewsAi, NewsFeed, NewsStory } from '@/src/news/types';
import { fetchNewsAi, fetchStoredNews, updateNews } from '@/src/ui/news/newsApi';
import { Story, type Translations } from '@/src/ui/news/Story';
import { newsPath } from '@/src/ui/shell/paths';
import { HomePart } from './HomePart';

const SHOWN = 3;

/**
 * The first stories of the news page, without filings, which are routine, and without stock-picking columns. With translations, those that have one come first,
 * because the newest are translated only when the news page is opened.
 */
export function topStories(stories: NewsStory[], translations: Translations): NewsStory[] {
  const told = stories.filter(({ kind, weak }) => kind !== 'filing' && !weak);
  return [...told.filter(({ id }) => translations[id]), ...told.filter(({ id }) => !translations[id])].slice(0, SHOWN);
}

export function HomeNews({ wide }: { wide: boolean }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const [feed, setFeed] = useState<NewsFeed | null>(null);
  const [ai, setAi] = useState<NewsAi | null>(null);
  const [state, setState] = useState<'updating' | 'done' | 'failed'>('updating');

  useEffect(() => {
    let current = true;
    async function load() {
      // Together, so that no headline changes its language while it is read.
      const [stored, storedAi] = await Promise.all([fetchStoredNews().catch(() => null), fetchNewsAi(lang).catch(() => null)]);
      if (!current) return;
      setAi(storedAi);
      if (stored) setFeed(stored);
      try {
        const updated = await updateNews(false, false);
        if (current) { setFeed(updated); setState('done'); }
      } catch {
        if (current) setState('failed');
      }
    }
    void load();
    return () => { current = false; };
  }, [lang]);

  const translations = ai?.translations ?? {};
  const stories = topStories(feed?.stories ?? [], translations);
  return (
    <HomePart id="news" tint="rose" title={t.home.news} more={{ name: t.newsAll, href: newsPath() }} className={wide ? 'lg:col-span-2' : ''}>
      {state === 'failed' && <p role="alert" className="py-4 text-warn">{t.newsFailed}</p>}
      {stories.length === 0 && state !== 'failed' && <p className="py-4 text-muted">{state === 'updating' ? t.loading : t.home.noNews}</p>}
      <ul className={`mt-2 grid grid-cols-1 gap-x-16 wrap-anywhere ${wide ? 'lg:grid-cols-3' : ''}`}>
        {stories.map((story) => <Story key={story.id} story={story} translation={translations[story.id]} brief />)}
      </ul>
      {stories.some(({ id }) => translations[id]) && <p className="mt-2 text-sm text-muted">{t.newsTranslated}</p>}
    </HomePart>
  );
}
