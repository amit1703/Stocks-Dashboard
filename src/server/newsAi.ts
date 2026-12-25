import { createHash } from 'node:crypto';
import samples from '@/fixtures/news-ai.json';
import { isIn, type Lang } from '@/src/i18n/lang';
import { GeminiError, SpendingLimitError, type Generate } from '@/src/news/gemini';
import { rankStories } from '@/src/news/rank';
import { planSummary, writeSummary, type SummaryPlan } from '@/src/news/summarize';
import { translateStories } from '@/src/news/translate';
import type { NewsAi, NewsAiPart, NewsStory } from '@/src/news/types';
import type { Database } from '@/src/store/db';
import { getNewsState, listNews, listTranslations, saveTranslations, setNewsState } from '@/src/store/news';
import { listTickers } from '@/src/store/watchlist';
import { liveGenerate } from './gemini';
import { isFixtureMode } from './live';
import { newsDeps, readNews, recentSince, type NewsDeps } from './news';
import { limitOf } from './spending';

const PAUSE = 10 * 60 * 1000;  // after a failure, so that opening the page does not repeat it
const FIRST_BATCH = 10;        // stories translated first: what is on the screen
const BATCH = 30;              // stories in each later translation request
const TRANSLATED = 60;         // the top stories, translated ahead; the others when they come on the screen
const ATTEMPTS = 2;            // for a headline that the model leaves out or in English, so that it cannot hold up the others
const VERSION = 4;             // raise it when the prompt changes, to write the summaries again

export interface NewsAiDeps { news: NewsDeps; generate: Generate | null; }
export const aiDeps = (): NewsAiDeps => ({ news: newsDeps(), generate: liveGenerate() });

interface StoredSummary { key: string; madeAt: string; categories: NonNullable<NewsAi['summary']>['categories']; }

const summaryState = (lang: Lang) => `summary:${lang}`;
const keyOf = ({ stories, categories }: SummaryPlan) => createHash('sha256').update(JSON.stringify([
  VERSION, Object.entries(categories).map(([id, numbers]) => [id, numbers.map((number) => stories[number - 1].id).sort()]),
])).digest('hex');

/** What there is to write: `untranslated` are all the headlines without Hebrew, the most important first. Finnhub's terms do not allow passing its data on, so its articles are left out. */
function pending({ live, ...rest }: NewsDeps, lang: Lang): { plan: SummaryPlan | null; key: string; untranslated: NewsStory[] } {
  const { db, now } = live;
  const watchlist = listTickers(db);
  const items = listNews(db, watchlist, new Date(recentSince(now()))).filter((item) => item.source !== 'finnhub');
  const plan = planSummary(rankStories(items, watchlist, null, now()), now());
  const key = keyOf(plan);
  const allowed = new Set(items.map((item) => item.id));
  const done = new Set(listTranslations(db, lang).map(({ id }) => id));
  return {
    plan: plan.stories.length > 0 && getNewsState<StoredSummary>(db, summaryState(lang))?.key !== key ? plan : null,
    key,
    untranslated: lang === 'en' ? [] : readNews({ live, ...rest }).stories
      // The titles of filings are ours and have a translation in src/i18n/filings.ts.
      .filter((story) => story.kind !== 'filing' && allowed.has(story.id) && !done.has(story.id)),
  };
}

type Pauses = Partial<Record<NewsAiPart, { until: number; note: string; limit?: number }>>; // limit: the spending limit that was reached
const paused = new WeakMap<Database, Pauses>(); // in memory, so a restart with a new key tries at once. A summary that failed does not hold up the headlines
const running = new WeakMap<Database, Map<string, Promise<boolean>>>();

const pauseOf = ({ live: { db, now } }: NewsDeps, part: NewsAiPart) => {
  const pause = paused.get(db)?.[part];
  if (!pause || now().getTime() >= pause.until) return null;
  return pause.limit === undefined || pause.limit === limitOf(db) ? pause : null; // another limit ends the wait
};

const attempts = new WeakMap<Database, Map<string, number>>(); // by story id, in memory: a restart tries once more
const attemptsOf = (db: Database) => {
  const known = attempts.get(db) ?? new Map<string, number>();
  attempts.set(db, known);
  return known;
};
/** The model was asked often enough for this headline, which stays as it was published. */
export const isGivenUp = (db: Database, id: string): boolean => (attemptsOf(db).get(id) ?? 0) >= ATTEMPTS;

/** Why headlines are not translated now, or undefined. */
export const headlinesFailure = (news: NewsDeps): string | undefined => pauseOf(news, 'headlines')?.note;

/** The headlines still to translate that are translated ahead, before anyone looks at them. */
function ahead(news: NewsDeps, untranslated: NewsStory[]): NewsStory[] {
  const top = new Set(readNews(news).stories.slice(0, TRANSLATED).map(({ id }) => id));
  return untranslated.filter(({ id }) => top.has(id) && !isGivenUp(news.live.db, id));
}

async function translateAndCount(db: Database, stories: NewsStory[], generate: Generate): Promise<boolean> {
  const translations = await translateStories(stories, generate);
  saveTranslations(db, 'he', translations);
  const done = new Set(translations.map(({ id }) => id));
  const known = attemptsOf(db);
  for (const { id } of stories) if (!done.has(id)) known.set(id, (known.get(id) ?? 0) + 1);
  return translations.length > 0;
}

/** The stored summary. One that is not in its language was stored before that was checked, and is written again. */
function storedSummary(db: Database, lang: Lang): NewsAi['summary'] {
  const stored = getNewsState<StoredSummary>(db, summaryState(lang));
  const points = Object.values(stored?.categories ?? {}).flat();
  return stored && points.every(({ text }) => isIn(text, lang)) ? { madeAt: stored.madeAt, categories: stored.categories } : null;
}

/** What is stored, without asking the model for anything. */
export function readNewsAi(lang: Lang, given?: NewsAiDeps): NewsAi {
  if (!given && isFixtureMode()) return samples[lang] as NewsAi;
  const { news, generate } = given ?? aiDeps();
  if (!generate) {
    return { enabled: false, summary: null, translations: {}, more: false, note: 'Add GEMINI_API_KEY to .env.local to see AI summaries and Hebrew headlines.' };
  }
  const { db } = news.live;
  const { untranslated } = pending(news, lang);
  const failed = Object.fromEntries((['summary', 'headlines'] as const).flatMap((part) => {
    const pause = part === 'headlines' && untranslated.length === 0 ? null : pauseOf(news, part);
    return pause ? [[part, pause.note]] : [];
  }));
  const waiting = new Set(untranslated.filter(({ id }) => !isGivenUp(db, id)).map(({ id }) => id));
  const translated = new Set(listTranslations(db, lang).map(({ id }) => id));
  const english = lang === 'en' ? [] : readNews(news).stories
    .filter(({ id, kind }) => kind !== 'filing' && !waiting.has(id) && !translated.has(id)).map(({ id }) => id);
  return {
    enabled: true,
    ...(english.length > 0 && { english }),
    summary: storedSummary(db, lang),
    translations: Object.fromEntries(listTranslations(db, lang).map(({ id, title, summary }) => [id, { title, summary }])),
    more: !failed.headlines && ahead(news, untranslated).length > 0,
    ...(Object.keys(failed).length > 0 && { failed }),
  };
}

async function summarize(news: NewsDeps, lang: Lang, generate: Generate): Promise<boolean> {
  const { db, now } = news.live;
  const { plan, key } = pending(news, lang);
  if (!plan) return false;
  const categories = await writeSummary(plan, lang, generate);
  if (Object.keys(categories).length === 0) throw new GeminiError('Gemini gave no usable answer.');
  setNewsState(db, summaryState(lang), { key, madeAt: now().toISOString(), categories } satisfies StoredSummary);
  return true;
}

/**
 * Translates one batch: the given stories, those on the screen, or else the next ones to translate ahead. The first of
 * these is small, so that the top of the screen is in Hebrew soon.
 */
async function translate(news: NewsDeps, lang: Lang, generate: Generate, ids?: string[]): Promise<boolean> {
  const { db } = news.live;
  const { untranslated } = pending(news, lang);
  let batch: NewsStory[];
  if (ids) {
    const wanted = new Set(ids);
    batch = untranslated.filter(({ id }) => wanted.has(id) && !isGivenUp(db, id));
  } else {
    const triedBefore = ({ id }: NewsStory) => attemptsOf(db).get(id) ?? 0;
    const next = ahead(news, untranslated).sort((a, b) => triedBefore(a) - triedBefore(b));
    const top = new Set(readNews(news).stories.slice(0, FIRST_BATCH).map(({ id }) => id));
    const first = next.filter((story) => top.has(story.id) && triedBefore(story) === 0);
    batch = first.length > 0 ? first : next;
  }
  return batch.length > 0 && translateAndCount(db, batch.slice(0, BATCH), generate);
}

/** Runs one request to the model. After a failure none is made for a while, and the page says why. */
async function attempt(news: NewsDeps, part: NewsAiPart, name: string, work: () => Promise<boolean>): Promise<boolean> {
  try {
    return await work();
  } catch (error) {
    console.warn(`The news could not be processed (${name}):`, error);
    const note = error instanceof GeminiError ? error.message : 'Gemini gave no usable answer.';
    paused.set(news.live.db, { ...paused.get(news.live.db), [part]: { until: news.live.now().getTime() + PAUSE, note, ...(error instanceof SpendingLimitError && { limit: limitOf(news.live.db) }) } });
    return false;
  }
}

/** Translates the given stories, those that have no translation yet. Two open tabs share one request. */
export async function translateMissing(stories: NewsStory[], { news, generate }: NewsAiDeps): Promise<void> {
  const { db } = news.live;
  const done = new Set(listTranslations(db, 'he').map(({ id }) => id));
  const missing = stories.filter(({ id }) => !done.has(id) && !isGivenUp(db, id));
  if (!generate || pauseOf(news, 'headlines') || missing.length === 0) return;
  const tasks = running.get(db) ?? new Map<string, Promise<boolean>>();
  running.set(db, tasks);
  const name = `stories:${missing.map(({ id }) => id).join(' ')}`;
  const task = tasks.get(name) ?? attempt(news, 'headlines', name, async () => {
    for (let left = missing; left.length > 0;) {
      await translateAndCount(db, left, generate);
      const saved = new Set(listTranslations(db, 'he').map(({ id }) => id));
      left = left.filter(({ id }) => !saved.has(id) && !isGivenUp(db, id));
    }
    return true;
  }).finally(() => tasks.delete(name));
  tasks.set(name, task);
  await task;
}

/** Adds the summary or a batch of headlines. The caller asks again while there is more. With retry, the reader pressed for it, so the pause after a failure ends. ids: the headlines on the screen, in place of the next ones. */
export async function updateNewsAi(lang: Lang, part: NewsAiPart, given?: NewsAiDeps, { retry = false, ids }: { retry?: boolean; ids?: string[] } = {}): Promise<NewsAi> {
  if (!given && isFixtureMode()) return readNewsAi(lang);
  const deps = given ?? aiDeps();
  const { generate, news } = deps;
  if (retry) {
    paused.set(news.live.db, { ...paused.get(news.live.db), [part]: undefined });
    if (part === 'headlines') attempts.delete(news.live.db);
  }
  if (!generate || pauseOf(news, part)) return readNewsAi(lang, deps);
  const { db } = news.live;
  const tasks = running.get(db) ?? new Map<string, Promise<boolean>>();
  running.set(db, tasks);
  // Two open tabs share one request instead of paying twice.
  const name = `${part}:${lang}${ids ? `:${[...ids].sort().join(' ')}` : ''}`;
  const task = tasks.get(name) ?? attempt(news, part, name, () => (part === 'summary' ? summarize(news, lang, generate) : translate(news, lang, generate, ids)))
    .finally(() => tasks.delete(name));
  tasks.set(name, task);
  await task;
  return readNewsAi(lang, deps);
}

/** Translates headlines that just arrived, also while the page is in English, once Hebrew has been used. */
export async function prepareHebrew(given?: NewsAiDeps): Promise<void> {
  if (!given && isFixtureMode()) return;
  const deps = given ?? aiDeps();
  if (!deps.generate || listTranslations(deps.news.live.db, 'he').length === 0) return;
  while ((await updateNewsAi('he', 'headlines', deps)).more);
}
