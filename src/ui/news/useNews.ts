import { useEffect, useRef, useState } from 'react';
import type { NewsFeed } from '@/src/news/types';
import { fetchStoredNews, updateNews } from './newsApi';

/** The news: what is stored shows at once, while the update runs. */
export function useNews(): { feed: NewsFeed | null; loading: boolean; failed: boolean; refresh: () => void } {
  const [feed, setFeed] = useState<NewsFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  function update(force: boolean) {
    setLoading(true);
    setFailed(false);
    void updateNews(force).then(setFeed, () => setFailed(true)).finally(() => setLoading(false));
  }

  useEffect(() => {
    if (started.current) return; // React runs effects twice in development
    started.current = true;
    fetchStoredNews().then((stored) => setFeed((current) => current ?? stored), () => {});
    update(false);
  }, []);

  return { feed, loading, failed, refresh: () => update(true) };
}
