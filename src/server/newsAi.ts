import { createHash } from 'node:crypto';
import samples from '@/fixtures/news-ai.json';
import type { Lang } from '@/src/i18n/lang';
import { geminiClient, GeminiError, type Generate } from '@/src/news/gemini';
import { rankStories } from '@/src/news/rank';
import { planSummary, writeSummary, type SummaryPlan } from '@/src/news/summarize';
import { translateStories } from '@/src/news/translate';
import type { NewsAi, NewsStory } from '@/src/news/types';
import type { Database } from '@/src/store/db';
import { getNewsState, listNews, listTranslations, saveTranslations, setNewsState } from '@/src/store/news';
import { listTickers } from '@/src/store/watchlist';
import { isFixtureMode } from './live';
import { newsDeps, readNews, recentSince, type NewsDeps } from './news';

const PAUSE = 10 * 60 * 1000;  // after a failure, so that opening the page does not repeat it
const BATCH = 25;              // stories in one translation request
const TRANSLATED = 150;        // the top stories; the rest stay in English
const VERSION = 1;             // raise it when the prompt changes, to write the summaries again

export interface NewsAiDeps { news: NewsDeps; generate: Generate | null; }
const aiDeps = (): NewsAiDeps => {
  const key = process.env.GEMINI_API_KEY?.trim();
  return { news: newsDeps(), generate: key ? geminiClient(key, process.env.GEMINI_MODEL?.trim() || undefined) : null };
};

interface StoredSummary { key: string; madeAt: string; categories: NonNullable<NewsAi['summary']>['categories']; }

const summaryState = (lang: Lang) => `summary:${lang}`;
const keyOf = ({ stories, categories }: SummaryPlan) => createHash('sha256').update(JSON.stringify([
  VERSION, Object.entries(categories).map(([id, numbers]) => [id, numbers.map((number) => stories[number - 1].id).sort()]),
])).digest('hex');

/** What there is to write. Finnhub's terms do not allow passing its data on, so its articles are left out. */
function pending({ live, ...rest }: NewsDeps, lang: Lang): { plan: SummaryPlan | null; key: string; untranslated: NewsStory[] } {
  const { db, now } = live;
  const watchlist = listTickers(db);
  const items = listNews(db, watchlist, new Date(recentSince(now()))).filter((item) => item.source !== 'finnhub');
  const plan = planSummary(rankStories(items, watchlist, null, now()));
  const key = keyOf(plan);
  const allowed = new Set(items.map((item) => item.id));
  const done = new Set(listTranslations(db, lang).map(({ id }) => id));
  return {
    plan: plan.stories.length > 0 && getNewsState<StoredSummary>(db, summaryState(lang))?.key !== key ? plan : null,
    key,
    untranslated: lang === 'en' ? [] : readNews({ live, ...rest }).stories.slice(0, TRANSLATED)
      // The titles of filings are ours and have a translation in src/i18n/filings.ts.
      .filter((story) => story.kind !== 'filing' && allowed.has(story.id) && !done.has(story.id)),
  };
}

const paused = new WeakMap<Database, { until: number; note: string }>(); // in memory, so a restart with a new key tries at once
const running = new WeakMap<Database, Map<Lang, Promise<boolean>>>();

const pauseOf = ({ live: { db, now } }: NewsDeps) => {
  const pause = paused.get(db);
  return pause && now().getTime() < pause.until ? pause : null;
};

/** What is stored, without asking the model for anything. */
export function readNewsAi(lang: Lang, given?: NewsAiDeps): NewsAi {
  if (!given && isFixtureMode()) return samples[lang] as NewsAi;
  const { news, generate } = given ?? aiDeps();
  if (!generate) {
    return { enabled: false, summary: null, translations: {}, more: false, note: 'Add GEMINI_API_KEY to .env.local to see AI summaries and Hebrew headlines.' };
  }
  const { db } = news.live;
  const stored = getNewsState<StoredSummary>(db, summaryState(lang));
  const { plan, untranslated } = pending(news, lang);
  const pause = pauseOf(news);
  return {
    enabled: true,
    summary: stored && { madeAt: stored.madeAt, categories: stored.categories },
    translations: Object.fromEntries(listTranslations(db, lang).map(({ id, title, summary }) => [id, { title, summary }])),
    more: !pause && (plan !== null || untranslated.length > 0),
    ...(pause && { note: pause.note }),
  };
}

/** Writes the summary when the news changed, and translates one batch. Returns whether anything was added. */
async function write({ news, generate }: NewsAiDeps & { generate: Generate }, lang: Lang): Promise<boolean> {
  const { db, now } = news.live;
  const { plan, key, untranslated } = pending(news, lang);
  const batch = untranslated.slice(0, BATCH);
  const results = await Promise.allSettled([
    (async () => {
      if (!plan) return false;
      const categories = await writeSummary(plan, lang, generate);
      if (Object.keys(categories).length === 0) throw new GeminiError('Gemini gave no usable answer.');
      setNewsState(db, summaryState(lang), { key, madeAt: now().toISOString(), categories } satisfies StoredSummary);
      return true;
    })(),
    (async () => {
      if (batch.length === 0) return false;
      const translations = await translateStories(batch, generate);
      saveTranslations(db, lang, translations);
      return translations.length > 0;
    })(),
  ]);
  const failure = results.find((result) => result.status === 'rejected');
  if (failure) {
    console.warn('The news could not be summarized or translated:', failure.reason);
    const note = failure.reason instanceof GeminiError ? failure.reason.message : 'Gemini gave no usable answer.';
    paused.set(db, { until: now().getTime() + PAUSE, note });
  }
  return results.some((result) => result.status === 'fulfilled' && result.value);
}

/** Adds what is missing, a part at a time. The caller asks again while there is more. */
export async function updateNewsAi(lang: Lang, given?: NewsAiDeps): Promise<NewsAi> {
  if (!given && isFixtureMode()) return readNewsAi(lang);
  const deps = given ?? aiDeps();
  const { generate, news } = deps;
  if (!generate || pauseOf(news)) return readNewsAi(lang, deps);
  const { db } = news.live;
  const tasks = running.get(db) ?? new Map<Lang, Promise<boolean>>();
  running.set(db, tasks);
  // Two open tabs share one request instead of paying twice.
  const task = tasks.get(lang) ?? write({ news, generate }, lang).finally(() => tasks.delete(lang));
  tasks.set(lang, task);
  const added = await task;
  const result = readNewsAi(lang, deps);
  return { ...result, more: result.more && added }; // a story the model keeps leaving out must not cause endless requests
}
