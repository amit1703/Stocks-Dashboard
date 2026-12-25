import { createHash } from 'node:crypto';
import sample from '@/fixtures/voices.json';
import { companyName } from '@/src/companies/names';
import { geminiClient, GeminiError, type Generate } from '@/src/news/gemini';
import { defaultFetch } from '@/src/news/sources';
import { countCallsSince, recordCall } from '@/src/store/cache';
import type { Database } from '@/src/store/db';
import { getNewsState, setNewsState } from '@/src/store/news';
import { findTicker } from '@/src/store/tickers';
import { forgetFailures, listVideos, recordFailure, saveNotes, saveVideos, type StoredVideo } from '@/src/store/voices';
import { feedUrl, parseVideoFeed, videoUrl } from '@/src/voices/feed';
import { PEOPLE, type Person } from '@/src/voices/people';
import { drawPicture, linkOf, type ReadVideo } from '@/src/voices/picture';
import type { PersonOnStock, Picture, StockTalk, VoicesPage } from '@/src/voices/types';
import { watchVideo } from '@/src/voices/watch';
import { DAY, MINUTE } from './cached';
import { ensureTickers, isFixtureMode, liveDeps, type LiveDeps } from './live';

const WINDOW_DAYS = 10;            // how far back the screen looks, and so how much is caught up after a break
const STOCK_DAYS = 60;             // the page of a stock looks further back, because a view of one company lasts longer
const STOCK_OPINIONS = 3;          // of each person, the newest first
const CHECK_EVERY = 30 * MINUTE;
const RETRY = 30 * MINUTE;         // after a failure; four times longer after each further one of the same video
const BETWEEN_VIDEOS = MINUTE;     // the free tier limits what is sent in a minute, and the news uses the same key
const BETWEEN_PAID = MINUTE / 12;
const CALLS = 'gemini-video';
const VERSION = 1;                 // raise it when the prompt of the picture changes, to write it again
const PICTURE = 'voices:picture';
const CHECKED = 'voices:checked';

const TOO_MANY = 'The daily number of videos was reached. The others will be summarized tomorrow.';
const NO_FEED = 'Some channels could not be checked.';

export interface VoicesDeps {
  live: LiveDeps;
  fetchText: (url: string) => Promise<string>;
  generate: Generate | null;
  people: Person[];
  videosADay: number;          // Infinity without a limit
  rest: () => Promise<void>;   // waits between two videos
}
/** VIDEOS_A_DAY is meant for a free key, which allows 8 hours of video a day: 12 videos are about 5 hours. */
const videosADay = () => Number(process.env.VIDEOS_A_DAY?.trim()) || Infinity;

export const voicesDeps = (): VoicesDeps => {
  const key = process.env.GEMINI_API_KEY?.trim();
  return {
    live: liveDeps(), fetchText: defaultFetch.text, people: PEOPLE, videosADay: videosADay(),
    generate: key ? geminiClient(key, process.env.GEMINI_MODEL?.trim() || undefined) : null,
    rest: () => new Promise((resolve) => { setTimeout(resolve, videosADay() === Infinity ? BETWEEN_PAID : BETWEEN_VIDEOS).unref(); }),
  };
};

interface State { task?: Promise<void>; pausedUntil: number; note?: string; feedNote?: string; }
interface StoredPicture { key: string; picture: Picture; }

// On globalThis, because the timer and the pages are separate bundles of the server, and a video must not be paid for twice.
const shared = globalThis as { __voices?: WeakMap<Database, State>; __voicesTimer?: ReturnType<typeof setInterval> };
function stateOf(db: Database): State {
  const states = (shared.__voices ??= new WeakMap());
  if (!states.has(db)) states.set(db, { pausedUntil: 0 });
  return states.get(db)!;
}

const isRead = (video: StoredVideo): video is StoredVideo & ReadVideo => video.notes !== null;

/** The videos of the people in the list from the last days. */
function recentVideos({ live: { db, now }, people }: VoicesDeps): StoredVideo[] {
  const known = new Set(people.map(({ id }) => id));
  return listVideos(db, new Date(now().getTime() - WINDOW_DAYS * DAY)).filter(({ personId }) => known.has(personId));
}

const isDue = ({ notes, failures, triedAt }: StoredVideo, now: Date) =>
  notes === null && (triedAt === null || now.getTime() - Date.parse(triedAt) >= RETRY * 4 ** (failures - 1));

const keyOf = (videos: ReadVideo[]) => createHash('sha256').update(JSON.stringify([VERSION, videos.map(({ id }) => id)])).digest('hex');

/** What each person says about each stock now: the newest opinion counts. Stocks of several people come first. */
function stockTalk(videos: ReadVideo[], db: Database): StockTalk[] {
  const talks = new Map<string, StockTalk>();
  for (const video of videos) {
    for (const { ticker, mood, text, at } of video.notes.stocks) {
      const row = findTicker(db, ticker);
      if (!row) continue; // a ticker that does not exist is a mistake of the model
      const talk = talks.get(ticker) ?? { ticker, name: companyName(ticker, row.name), opinions: [] };
      talks.set(ticker, talk);
      if (talk.opinions.every(({ personId }) => personId !== video.personId)) {
        talk.opinions.push({ personId: video.personId, mood, text, link: linkOf(video, at) });
      }
    }
  }
  return [...talks.values()].sort((a, b) => b.opinions.length - a.opinions.length); // equal ones stay in the order of the videos
}

/** What is stored, without asking anyone. */
export function readVoices(given?: VoicesDeps): VoicesPage {
  if (!given && isFixtureMode()) return sample as VoicesPage;
  const deps = given ?? voicesDeps();
  const { live: { db }, generate, people } = deps;
  const videos = recentVideos(deps);
  const read = videos.filter(isRead);
  const { task, note, feedNote } = stateOf(db);
  const notes = generate ? [note, feedNote].filter(Boolean).join(' ') : 'Add GEMINI_API_KEY to .env.local to see what is said in the videos.';
  return {
    enabled: generate !== null,
    checkedAt: getNewsState<string>(db, CHECKED),
    working: task !== undefined,
    waiting: videos.length - read.length,
    ...(notes && { note: notes }),
    days: WINDOW_DAYS,
    picture: read.length > 0 ? getNewsState<StoredPicture>(db, PICTURE)?.picture ?? null : null,
    people: people.map(({ id, name, channel, handle }) => ({
      id, name, channel, url: `https://www.youtube.com/@${handle}`,
      videos: videos.filter(({ personId }) => personId === id).map((video) => ({ ...linkOf(video), url: videoUrl(video.id), read: isRead(video) })),
    })),
    stocks: stockTalk(read, db),
  };
}

/** What the people in the list said about one stock in the videos that were read. Nothing is asked for, so it costs nothing. */
export function voicesOnStock(ticker: string, given?: VoicesDeps): PersonOnStock[] {
  if (!given && isFixtureMode()) {
    const { people, stocks } = sample as VoicesPage;
    return (stocks.find((talk) => talk.ticker === ticker)?.opinions ?? [])
      .map((opinion) => ({ person: opinion.personId, name: people.find(({ id }) => id === opinion.personId)!.name, opinions: [opinion] }));
  }
  const { live: { db, now }, people } = given ?? voicesDeps();
  const videos = listVideos(db, new Date(now().getTime() - STOCK_DAYS * DAY)).filter(isRead);
  return people.map(({ id, name }) => ({
    person: id, name,
    opinions: videos.filter(({ personId }) => personId === id).flatMap((video) => video.notes.stocks
      .filter((stock) => stock.ticker === ticker)
      .map(({ mood, text, at }) => ({ personId: id, mood, text, link: linkOf(video, at) }))).slice(0, STOCK_OPINIONS),
  })).filter(({ opinions }) => opinions.length > 0)
    .sort((a, b) => b.opinions[0].link.publishedAt.localeCompare(a.opinions[0].link.publishedAt));
}

async function checkChannels({ live: { db, now }, fetchText, people }: VoicesDeps, state: State): Promise<void> {
  let failed = 0;
  await Promise.all(people.map(async ({ id, channelId, channel }) => {
    try {
      saveVideos(db, parseVideoFeed(await fetchText(feedUrl(channelId)), id));
    } catch (error) {
      failed++;
      console.warn(`The videos of ${channel} could not be listed:`, error);
    }
  }));
  state.feedNote = failed > 0 ? NO_FEED : undefined;
  if (failed < people.length) setNewsState(db, CHECKED, now().toISOString());
}

/** Limits, credit that ran out and lost connections have nothing to do with the video, so they do not count against it. */
const isOutage = (error: unknown) => error instanceof GeminiError && /limit|credit|reached/.test(error.message);
const isKeyProblem = (error: unknown) => error instanceof GeminiError && /GEMINI_/.test(error.message);
const messageOf = (error: unknown) => (error instanceof GeminiError ? error.message : 'Gemini gave no usable answer.');

function pause(state: State, now: Date, error: unknown): void {
  state.note = messageOf(error);
  state.pausedUntil = now.getTime() + RETRY;
}

/** Watches the videos that wait, the newest first. Returns false when Gemini cannot be asked for now. */
async function watchWaiting(deps: VoicesDeps, state: State, generate: Generate): Promise<boolean> {
  const { live: { db, now }, people, rest, videosADay: limit } = deps;
  const next = () => recentVideos(deps).find((video) => isDue(video, now()));
  for (let video = next(); video; video = next()) {
    if (countCallsSince(db, CALLS, new Date(now().getTime() - DAY)) >= limit) {
      state.note = TOO_MANY;
      return true;
    }
    recordCall(db, CALLS, now());
    const { id, personId, title } = video;
    try {
      saveNotes(db, id, await watchVideo(video, people.find((person) => person.id === personId)!, generate));
      state.note = undefined;
    } catch (error) {
      console.warn(`The video "${title}" could not be summarized:`, error);
      if (!isOutage(error)) recordFailure(db, id, now());
      if (isOutage(error) || isKeyProblem(error)) {
        pause(state, now(), error);
        return false;
      }
    }
    if (next()) await rest();
  }
  return true;
}

async function updatePicture(deps: VoicesDeps, state: State, generate: Generate): Promise<void> {
  const { live: { db, now }, people } = deps;
  const videos = recentVideos(deps).filter(isRead);
  const key = keyOf(videos);
  if (videos.length === 0 || getNewsState<StoredPicture>(db, PICTURE)?.key === key) return;
  try {
    setNewsState(db, PICTURE, { key, picture: await drawPicture(videos, now(), generate, people) } satisfies StoredPicture);
  } catch (error) {
    console.warn('The picture of what everyone thinks could not be written:', error);
    pause(state, now(), error);
  }
}

async function round(deps: VoicesDeps, state: State, force: boolean): Promise<void> {
  const { live, generate } = deps;
  const { db, now } = live;
  const checkedAt = getNewsState<string>(db, CHECKED);
  if (force || !checkedAt || now().getTime() - Date.parse(checkedAt) >= CHECK_EVERY - MINUTE) await checkChannels(deps, state);
  if (!generate) return;
  if (force) {
    forgetFailures(db);
    state.pausedUntil = 0;
  }
  if (now().getTime() < state.pausedUntil) return;
  state.note = undefined;
  // Without the SEC's list no stock can be shown, but the videos can still be summarized.
  await ensureTickers(live).catch((error) => console.warn('No ticker list for the videos:', error));
  if (await watchWaiting(deps, state, generate)) await updatePicture(deps, state, generate);
}

/**
 * Asks the channels for new videos, and summarizes those that were not yet. `done` is
 * settled when all of it is finished, which can take many minutes. Only one round runs at a time.
 */
export function startVoices(options: { force?: boolean } = {}, given?: VoicesDeps): { done: Promise<void> } {
  if (!given && isFixtureMode()) return { done: Promise.resolve() };
  const deps = given ?? voicesDeps();
  const state = stateOf(deps.live.db);
  state.task ??= round(deps, state, options.force === true)
    .catch((error) => console.warn('The videos could not be updated:', error))
    .finally(() => { state.task = undefined; });
  return { done: state.task };
}

/** Checks the channels for as long as the dashboard runs, whether a page is open or not. */
export function watchChannels(): void {
  if (isFixtureMode() || shared.__voicesTimer) return;
  const check = () => { startVoices(); };
  shared.__voicesTimer = setInterval(check, CHECK_EVERY);
  shared.__voicesTimer.unref();
  check();
}
