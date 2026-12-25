'use client';

import { useEffect, useState, type JSX } from 'react';
import { LIMIT_REACHED } from '@/src/ai/spending';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { NewsAi, NewsFeed, NewsStory } from '@/src/news/types';
import { AiNote } from '@/src/ui/ai/AiNote';
import { fetchNewsAi, fetchStoredNews, updateNews } from '@/src/ui/news/newsApi';
import { Story, untranslatedReason, type Translations } from '@/src/ui/news/Story';
import { newsPath } from '@/src/ui/shell/paths';
import { HomePart, PartLoading, PartNote } from './HomePart';

const SHOWN = 3;
const ATTEMPTS = 2; // after these the server says that a headline stays in English

/**
 * The first stories of the news page, without filings, which are routine, and without stock-picking columns. With translations, those that have one come first,
 * so that Hebrew shows at once and not after a wait.
 */
export function topStories(stories: NewsStory[], translations: Translations): NewsStory[] {
  const told = stories.filter(({ kind, weak }) => kind !== 'filing' && !weak);
  return [...told.filter(({ id }) => translations[id]), ...told.filter(({ id }) => !translations[id])].slice(0, SHOWN);
}

export function HomeNews({ className }: { className?: string }): JSX.Element {
  const lang = useLang();
  const t = useMessages();
  const [feed, setFeed] = useState<NewsFeed | null>(null);
  const [ai, setAi] = useState<NewsAi | null>(null);
  const [state, setState] = useState<'updating' | 'done' | 'failed'>('updating');

  const [translating, setTranslating] = useState(false);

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
        if (!current) return;
        setFeed(updated);
        setState('done');
        // Only what is on this page and has no Hebrew: at most three headlines, and mostly none.
        const waiting = (from: NewsAi | null) => topStories(updated.stories, from?.translations ?? {})
          .filter((story) => from?.enabled && untranslatedReason(story, lang, from, !from.failed?.headlines) === 'waiting').map(({ id }) => id);
        let latest = storedAi;
        setTranslating(waiting(latest).length > 0);
        for (let i = 0; i < ATTEMPTS && current && waiting(latest).length > 0; i++) {
          latest = await fetchNewsAi(lang, 'headlines', false, waiting(latest)).catch(() => null);
          if (current && latest) setAi(latest);
        }
        if (current) setTranslating(false);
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
    <HomePart id="news" title={t.home.news} more={{ name: t.newsAll, href: newsPath() }} className={className}>
      {state === 'failed' && <PartNote alert>{t.newsFailed}</PartNote>}
      {stories.length === 0 && state === 'updating' && <PartLoading>{t.loading}</PartLoading>}
      {stories.length === 0 && state !== 'failed' && state !== 'updating' && <PartNote>{t.home.noNews}</PartNote>}
      {stories.length > 0 && (
        <ul className="divide-y divide-line border-t border-line wrap-anywhere">
          {stories.map((story) => <Story key={story.id} story={story} translation={translations[story.id]} untranslated={untranslatedReason(story, lang, ai?.enabled ? ai : null, translating)} brief />)}
        </ul>
      )}
      {ai?.failed?.headlines === LIMIT_REACHED && <p role="status" className="border-t border-line pt-3 text-sm text-warn"><AiNote note={LIMIT_REACHED} /></p>}
      {stories.some(({ id }) => translations[id]) && <p className="border-t border-line pt-3 text-[13px] text-faint">{t.newsTranslated}</p>}
    </HomePart>
  );
}
