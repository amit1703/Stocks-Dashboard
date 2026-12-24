import type { Lang } from '@/src/i18n/lang';
import type { NewsAi, NewsFeed } from '@/src/news/types';

const URL = '/api/news';

async function send(init?: RequestInit): Promise<NewsFeed> {
  const response = await fetch(URL, init);
  if (!response.ok) throw new Error(`News request failed with status ${response.status}`);
  return response.json();
}

/** What is stored, at once. */
export const fetchStoredNews = () => send();

/** Fetches from the sources when the stored news is old, or always with force. */
export const updateNews = (force = false) => send({
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ force }),
});

/** The stored summaries and translations; with write, the server first adds a part of what is missing. */
export async function fetchNewsAi(lang: Lang, write: boolean): Promise<NewsAi> {
  const response = await fetch(`${URL}/ai?lang=${lang}`, write ? { method: 'POST' } : undefined);
  if (!response.ok) throw new Error(`News summary request failed with status ${response.status}`);
  return response.json();
}
