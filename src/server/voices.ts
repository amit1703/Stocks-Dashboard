import { createHash } from 'node:crypto';
import sample from '@/fixtures/voices.json';
import { companyName } from '@/src/companies/names';
import { GeminiError, SpendingLimitError, type Generate } from '@/src/news/gemini';
import { defaultFetch } from '@/src/news/sources';
import { countCallsSince, recordCall } from '@/src/store/cache';
import type { Database } from '@/src/store/db';
import { getNewsState, setNewsState } from '@/src/store/news';
import { findTicker } from '@/src/store/tickers';
import { deleteVideos, forgetFailures, listChannels, listVideos, recordFailure, saveNotes, saveVideos, type StoredVideo } from '@/src/store/voices';
import { feedUrl, parseVideoFeed, videoUrl } from '@/src/voices/feed';
import { channelUrl, PEOPLE, personOf, type Person } from '@/src/voices/people';
import { hasHebrew, withHebrew } from '@/src/voices/hebrew';
import { drawPicture, isInHebrew, linkOf, type ReadVideo } from '@/src/voices/picture';
import type { LatestVideo, PersonOnStock, Picture, Point, StockTalk, Text, VideoNotes, VoicesPage } from '@/src/voices/types';
import { watchVideo } from '@/src/voices/watch';
import { DAY, MINUTE } from './cached';
import { liveGenerate } from './gemini';
import { ensureTickers, isFixtureMode, liveDeps, type LiveDeps } from './live';

const SHOW_DAYS = 30;              // how long a video counts as what someone thinks now
const KEEP_DAYS = 90;              // until then it is still on the page of a stock, as what was said earlier. Then it is deleted
const CATCH_UP_DAYS = 10;          // only videos as new as this are summarized, so a new channel or a break does not cost a month of videos
const LATEST = 20;                 // how many of the newest videos are listed with their summaries
const POINTS = 3;                  // how many points stand in the place of a summary
const EARLIER = 5;                 // how much is shown of what each person said earlier
const CHECK_EVERY = 30 * MINUTE;
const RETRY = 30 * MINUTE;         // after a failure; four times longer after each further one of the same video
const BETWEEN_VIDEOS = MINUTE;     // the free tier limits what is sent in a minute, and the news uses the same key
const BETWEEN_PAID = MINUTE / 12;
const CALLS = 'gemini-video';
const VERSION = 3;                 // raise it when the prompt of the picture changes, to write it again
const PICTURE = 'voices:picture';
const CHECKED = 'voices:checked';
const REMOVED = 'voices:unfollowed'; // ids of people whom the reader took off the list
const REMOVED_VIDEOS = 'voices:removed-videos'; // ids of videos that do not count, whether they were found or added by hand
const SEEN = 'voices:seen';          // ids of videos that the reader opened or marked
const PAUSED = 'voices:paused';      // ids of people in the list whose new videos are not summarized

const TOO_MANY = 'The daily number of videos was reached. The others will be summarized tomorrow.';
const OLD_PICTURE = 'The general picture could not be updated, so it is an older one.';
const NO_FEED = 'Some channels could not be checked.';

export interface VoicesDeps {
  live: LiveDeps;
  fetchText: (url: string) => Promise<string>;
  generate: Generate | null;
  people: Person[];            // the list that the screen starts with
  videosADay: number;          // Infinity without a limit
  rest: () => Promise<void>;   // waits between two videos
}
/** VIDEOS_A_DAY is meant for a free key, which allows 8 hours of video a day: 12 videos are about 5 hours. */
const videosADay = () => Number(process.env.VIDEOS_A_DAY?.trim()) || Infinity;

export const voicesDeps = (): VoicesDeps => ({
  live: liveDeps(), fetchText: defaultFetch.text, people: PEOPLE, videosADay: videosADay(), generate: liveGenerate(),
  rest: () => new Promise((resolve) => { setTimeout(resolve, videosADay() === Infinity ? BETWEEN_PAID : BETWEEN_VIDEOS).unref(); }),
});

interface State { task?: Promise<void>; again?: boolean; noHebrew?: Set<string>; pausedUntil: number; pictureAfter: number; note?: string; pictureNote?: string; feedNote?: string; }
interface StoredPicture { key: string; picture: Picture; }

// On globalThis, because the timer and the pages are separate bundles of the server, and a video must not be paid for twice.
const shared = globalThis as { __voices?: WeakMap<Database, State>; __voicesTimer?: ReturnType<typeof setInterval> };
function stateOf(db: Database): State {
  const states = (shared.__voices ??= new WeakMap());
  if (!states.has(db)) states.set(db, { pausedUntil: 0, pictureAfter: 0 });
  return states.get(db)!;
}

const isRead = (video: StoredVideo): video is StoredVideo & ReadVideo => video.notes !== null;

/** A list of ids that the reader changes. */
const idList = (key: string) => ({
  all: (db: Database) => new Set(getNewsState<string[]>(db, key)),
  has: (db: Database, id: string) => (getNewsState<string[]>(db, key) ?? []).includes(id),
  set: (db: Database, id: string, listed: boolean) => {
    const others = (getNewsState<string[]>(db, key) ?? []).filter((other) => other !== id);
    setNewsState(db, key, listed ? [...others, id] : others);
  },
});
export const removed = idList(REMOVED);
export const paused = idList(PAUSED);
export const removedVideos = idList(REMOVED_VIDEOS);
export const seenVideos = idList(SEEN);

export interface Listed extends Person { following: boolean; }

/** Everyone on the screen: the first list and then those who were added, without those who were removed. */
export function listed({ live: { db }, people }: VoicesDeps): Listed[] {
  const added = listChannels(db).filter(({ channelId }) => people.every((person) => person.channelId !== channelId)).map(personOf);
  return [...people, ...added].filter(({ id }) => !removed.has(db, id)).map((person) => ({ ...person, following: !paused.has(db, person.id) }));
}

const daysAgo = (days: number, { live: { now } }: VoicesDeps) => new Date(now().getTime() - days * DAY);
const isWithin = (days: number, { publishedAt }: StoredVideo, deps: VoicesDeps) => Date.parse(publishedAt) >= daysAgo(days, deps).getTime();

/**
 * The videos of these days that were read, those that were added by hand, and those that wait.
 * Only new videos of someone who is followed wait; an older one that was never read is not listed.
 */
function currentVideos(deps: VoicesDeps, days = SHOW_DAYS): StoredVideo[] {
  const { db } = deps.live;
  const following = new Map(listed(deps).map((person) => [person.id, person.following]));
  const gone = removedVideos.all(db);
  return listVideos(db, daysAgo(days, deps)).filter((video) => following.has(video.personId) && !gone.has(video.id)
    && (video.kept || isRead(video) || (following.get(video.personId) && isWithin(CATCH_UP_DAYS, video, deps))));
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

/** The picture without people and videos that were removed since it was written. A point that rests on them goes too, until it is written again. */
function pictureOf({ madeAt, agree, disagree, people }: Picture, known: Person[], read: ReadVideo[], gone: Set<string>): Picture {
  const isKnown = (personId: string) => known.some(({ id }) => id === personId) && read.some((video) => video.personId === personId);
  const goneUrls = new Set([...gone].map((id) => videoUrl(id)));
  const keep = (points: Point[]) => points.filter(({ links }) => links.every(({ personId, url }) => isKnown(personId) && !goneUrls.has(url)));
  return {
    madeAt, agree: keep(agree), disagree: keep(disagree),
    people: Object.fromEntries(Object.entries(people).filter(([id]) => isKnown(id))
      .map(([id, { mood, macro, companies }]) => [id, { mood, macro: keep(macro), companies: keep(companies) }])),
  };
}

/** The newest videos of everyone together, each with what is said in it. */
function latestVideos(videos: StoredVideo[], db: Database): LatestVideo[] {
  const seen = seenVideos.all(db);
  return videos.slice(0, LATEST).map((video) => {
    const { id, notes, failures } = video;
    const said = !notes ? [] : notes.summary ? [{ text: notes.summary, url: null }]
      : [...notes.macro, ...notes.companies, ...notes.stocks].slice(0, POINTS).map(({ text, at }) => ({ text, url: videoUrl(id, at) }));
    return {
      ...linkOf(video), id, said, seen: seen.has(id), state: notes ? 'read' : failures > 0 ? 'failed' : 'waiting',
      stocks: (notes?.stocks ?? []).filter(({ ticker }) => findTicker(db, ticker)).map(({ ticker, mood }) => ({ ticker, mood })),
    };
  });
}

/** What is stored, without asking anyone. */
export function readVoices(given?: VoicesDeps): VoicesPage {
  if (!given && isFixtureMode()) return sample as VoicesPage;
  const deps = given ?? voicesDeps();
  const { live: { db }, generate } = deps;
  const people = listed(deps);
  const videos = currentVideos(deps);
  const read = videos.filter(isRead);
  const stored = read.length > 0 ? getNewsState<StoredPicture>(db, PICTURE)?.picture : null;
  const { task, note, pictureNote, feedNote } = stateOf(db);
  const notes = generate ? [note, pictureNote, feedNote].filter(Boolean).join(' ') : 'Add GEMINI_API_KEY to .env.local to see what is said in the videos.';
  return {
    enabled: generate !== null,
    checkedAt: getNewsState<string>(db, CHECKED),
    working: task !== undefined,
    waiting: videos.length - read.length,
    ...(notes && { note: notes }),
    days: SHOW_DAYS,
    latest: latestVideos(videos, db),
    picture: stored ? pictureOf(stored, people, read, removedVideos.all(db)) : null,
    people: people.map((person) => ({
      id: person.id, name: person.name, channel: person.channel, url: channelUrl(person), following: person.following,
      videos: videos.filter(({ personId }) => personId === person.id).map((video) => ({ ...linkOf(video), id: video.id, url: videoUrl(video.id), read: isRead(video) })),
    })),
    stocks: stockTalk(read, db),
  };
}

/** What the people in the list said about one stock in the videos that were read. Nothing is asked for, so it costs nothing. */
export function voicesOnStock(ticker: string, given?: VoicesDeps): PersonOnStock[] {
  if (!given && isFixtureMode()) {
    const { people, stocks } = sample as VoicesPage;
    return (stocks.find((talk) => talk.ticker === ticker)?.opinions ?? [])
      .map((opinion) => ({ person: opinion.personId, name: people.find(({ id }) => id === opinion.personId)!.name, latest: opinion, earlier: [] }));
  }
  const deps = given ?? voicesDeps();
  const videos = currentVideos(deps, KEEP_DAYS).filter(isRead);
  return listed(deps).flatMap(({ id, name }) => {
    const said = videos.filter(({ personId }) => personId === id).flatMap((video) => video.notes.stocks
      .filter((stock) => stock.ticker === ticker)
      .map(({ mood, text, at }) => ({ isCurrent: video.kept || isWithin(SHOW_DAYS, video, deps), opinion: { personId: id, mood, text, link: linkOf(video, at) } })));
    if (said.length === 0) return [];
    const latest = said.find(({ isCurrent }) => isCurrent)?.opinion ?? null;
    return [{ person: id, name, latest, earlier: said.map(({ opinion }) => opinion).filter((opinion) => opinion !== latest).slice(0, EARLIER) }];
  }).sort((a, b) => dayOf(b).localeCompare(dayOf(a)));
}
/** Those with a view of now come first, and then the newest. */
const dayOf = ({ latest, earlier }: PersonOnStock) => (latest ? `1 ${latest.link.publishedAt}` : `0 ${earlier[0].link.publishedAt}`);

async function checkChannels(deps: VoicesDeps, state: State): Promise<void> {
  const { live: { db, now }, fetchText } = deps;
  const people = listed(deps).filter(({ following }) => following);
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
  if (failed < people.length || people.length === 0) setNewsState(db, CHECKED, now().toISOString());
}

/** Limits, credit that ran out and lost connections have nothing to do with the video, so they do not count against it. */
const isOutage = (error: unknown) => error instanceof GeminiError && /limit|credit|reached/.test(error.message);
const isKeyProblem = (error: unknown) => error instanceof GeminiError && /GEMINI_/.test(error.message);
const messageOf = (error: unknown) => (error instanceof GeminiError ? error.message : 'Gemini gave no usable answer.');

function pause(state: State, now: Date, error: unknown): void {
  state.note = messageOf(error);
  if (error instanceof SpendingLimitError) return; // asking again costs nothing, and a higher limit takes effect at once
  state.pausedUntil = now.getTime() + RETRY;
}

const textsOf = ({ summary, macro, companies, stocks }: VideoNotes): { text: Text }[] => [...macro, ...companies, ...stocks, ...(summary ? [{ text: summary }] : [])];

/**
 * Writes the Hebrew of notes that came in English, from the English and without watching the video again. It covers
 * notes that were stored before this was checked. A video for which it fails is left alone until the next start.
 */
async function completeHebrew(deps: VoicesDeps, state: State, generate: Generate): Promise<void> {
  const { live: { db } } = deps;
  const people = listed(deps);
  state.noHebrew ??= new Set();
  for (const { id, notes } of currentVideos(deps, KEEP_DAYS).filter(isRead)) {
    const said = textsOf(notes);
    if (state.noHebrew.has(id) || said.every(({ text }) => hasHebrew(text))) continue;
    try {
      const texts = await withHebrew(said.map(({ text }) => text), people, generate);
      said.forEach((point, i) => { point.text.he = texts[i].he; });
      saveNotes(db, id, notes);
      if (texts.some(({ he }) => he === '')) state.noHebrew.add(id);
    } catch (error) {
      console.warn('The Hebrew of the notes of a video could not be written:', error);
      if (error instanceof SpendingLimitError) state.note = error.message;
      if (isOutage(error) || isKeyProblem(error)) return;
      state.noHebrew.add(id);
    }
  }
}

/** Watches the videos that wait: first those that were added by hand, which no limit holds back, and then the newest. Returns false when Gemini cannot be asked for now. */
async function watchWaiting(deps: VoicesDeps, state: State, generate: Generate): Promise<boolean> {
  const { live: { db, now }, rest, videosADay: limit } = deps;
  const next = () => {
    const due = currentVideos(deps).filter((video) => isDue(video, now()));
    return due.find(({ kept }) => kept) ?? due.at(0);
  };
  for (let video = next(); video; video = next()) {
    if (!video.kept && countCallsSince(db, CALLS, new Date(now().getTime() - DAY)) >= limit) {
      state.note = TOO_MANY;
      return true;
    }
    const { id, personId, title } = video;
    try {
      const notes = await watchVideo(video, listed(deps).find((person) => person.id === personId)!, generate).catch((error) => {
        if (!(error instanceof SpendingLimitError)) recordCall(db, CALLS, now()); // that one was not sent
        throw error;
      });
      recordCall(db, CALLS, now());
      saveNotes(db, id, notes);
      state.note = undefined;
      await completeHebrew(deps, state, generate);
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
  const { live: { db, now } } = deps;
  const videos = currentVideos(deps).filter(isRead);
  const key = keyOf(videos);
  const stored = getNewsState<StoredPicture>(db, PICTURE);
  if (videos.length === 0 || (stored?.key === key && isInHebrew(stored.picture))) {
    state.pictureNote = undefined;
    return;
  }
  if (now().getTime() < state.pictureAfter) return;
  try {
    setNewsState(db, PICTURE, { key, picture: await drawPicture(videos, now(), generate, listed(deps)) } satisfies StoredPicture);
    state.pictureNote = undefined;
  } catch (error) {
    console.warn('The picture of what everyone thinks could not be written:', error);
    if (isOutage(error) || isKeyProblem(error)) {
      pause(state, now(), error);
      return;
    }
    // Only the picture waits. New videos have nothing to do with it, and go on.
    state.pictureNote = stored ? OLD_PICTURE : messageOf(error);
    state.pictureAfter = now().getTime() + RETRY;
  }
}

async function round(deps: VoicesDeps, state: State, force: boolean): Promise<void> {
  const { live, generate } = deps;
  const { db, now } = live;
  deleteVideos(db, daysAgo(KEEP_DAYS, deps));
  const checkedAt = getNewsState<string>(db, CHECKED);
  if (force || !checkedAt || now().getTime() - Date.parse(checkedAt) >= CHECK_EVERY - MINUTE) await checkChannels(deps, state);
  if (!generate) return;
  if (force) {
    forgetFailures(db);
    state.pausedUntil = 0;
    state.pictureAfter = 0;
  }
  if (now().getTime() < state.pausedUntil) return;
  state.note = undefined;
  // Without the SEC's list no stock can be shown, but the videos can still be summarized.
  await ensureTickers(live).catch((error) => console.warn('No ticker list for the videos:', error));
  await completeHebrew(deps, state, generate);
  if (await watchWaiting(deps, state, generate)) await updatePicture(deps, state, generate);
}

/**
 * Asks the channels for new videos, and summarizes those that were not yet. `done` is
 * settled when all of it is finished, which can take many minutes. Only one round runs at a time.
 * `force` does not wait for the next check. `changed` says that people or videos were added or removed, so that a round
 * that is already running is followed by another one.
 */
export function startVoices(options: { force?: boolean; changed?: boolean } = {}, given?: VoicesDeps): { done: Promise<void> } {
  if (!given && isFixtureMode()) return { done: Promise.resolve() };
  const deps = given ?? voicesDeps();
  const state = stateOf(deps.live.db);
  if (options.changed && state.task) state.again = true;
  const rounds = async () => {
    await round(deps, state, options.force === true);
    while (state.again) {
      state.again = false;
      await round(deps, state, false);
    }
  };
  state.task ??= rounds()
    .catch((error) => console.warn('The videos could not be updated:', error))
    .finally(() => { state.task = undefined; state.again = false; });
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
