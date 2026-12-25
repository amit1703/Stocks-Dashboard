import type { Lang } from '@/src/i18n/lang';
import type { CompanyNews, NewsAi, NewsAiPart, NewsFeed } from '@/src/news/types';

const URL = '/api/news';

async function send(init?: RequestInit): Promise<NewsFeed> {
  const response = await fetch(URL, init);
  if (!response.ok) throw new Error(`News request failed with status ${response.status}`);
  return response.json();
}

/** What is stored, at once. */
export const fetchStoredNews = () => send();

/** Fetches from the sources when the stored news is old, or always with force. Without translate, nothing is sent to the AI model. */
export const updateNews = (force = false, translate = true) => send({
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(translate ? { force } : { force, translate }),
});

/** The stored summaries and translations; with a part, the server first adds some of what is missing in it. ids: the headlines to translate. */
export async function fetchNewsAi(lang: Lang, part?: NewsAiPart, retry = false, ids?: string[]): Promise<NewsAi> {
  const response = await (part ? fetch(`${URL}/ai?lang=${lang}&part=${part}${retry ? '&retry=1' : ''}`, { method: 'POST', ...(ids && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }) }) }) : fetch(`${URL}/ai?lang=${lang}`));
  if (!response.ok) throw new Error(`News summary request failed with status ${response.status}`);
  return response.json();
}

/** The latest headlines about a company; with translate, the server first adds the Hebrew that is missing. */
export async function fetchCompanyNews(ticker: string, lang: Lang, translate = false): Promise<CompanyNews> {
  const response = await fetch(`${URL}/company/${encodeURIComponent(ticker)}?lang=${lang}`, { method: translate ? 'POST' : 'GET' });
  if (!response.ok) throw new Error(`Company news request failed with status ${response.status}`);
  return response.json();
}
