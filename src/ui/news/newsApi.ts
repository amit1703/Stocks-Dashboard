import type { NewsFeed } from '@/src/news/types';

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
