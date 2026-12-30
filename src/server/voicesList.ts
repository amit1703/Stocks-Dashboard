import { findChannel, findVideo, latestVideos, NotOnYouTubeError, videosAMonth, type Channel } from '@/src/voices/lookup';
import { readPasted } from '@/src/voices/link';
import { personOf } from '@/src/voices/people';
import type { Added, AddError, AddProblem } from '@/src/voices/types';
import { addChannel, forgetNotes, isKept, keepVideo, saveVideos } from '@/src/store/voices';
import { isFixtureMode } from './live';
import { listed, paused, readVoices, removed, removedVideos, seenVideos, startVoices, voicesDeps, type VoicesDeps } from './voices';

const MANY_VIDEOS = 40; // a month, about 4 shekels. A channel with more than that is added only after the reader saw it

type Answer = Added | AddProblem;

/** Starts the summaries, and shows the screen as it is now. They go on after the answer. */
function begin(deps: VoicesDeps) {
  startVoices({ changed: true }, deps);
  return readVoices(deps);
}

/** What went wrong at YouTube, in one word for the reader. */
async function orProblem(work: () => Promise<Answer>): Promise<Answer> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof NotOnYouTubeError) return { error: 'not_found' };
    console.warn('YouTube could not be asked about a link:', error);
    return { error: 'unavailable' };
  }
}

const waitingOf = ({ page, id }: { page: Added['page']; id: string }) => page.people.find((person) => person.id === id)?.videos.filter(({ read }) => !read).length ?? 0;

/** The person of a channel: of the first list, of those who were added, or someone new. */
const personFor = (channel: Channel, { people }: VoicesDeps) => people.find(({ channelId }) => channelId === channel.channelId) ?? personOf(channel);

/** Puts someone on the list, also one who was removed from it. */
function putOnList(channel: Channel, following: boolean, deps: VoicesDeps): void {
  const { live: { db }, people } = deps;
  const { id } = personFor(channel, deps);
  if (people.every((person) => person.id !== id)) addChannel(db, channel);
  removed.set(db, id, false);
  paused.set(db, id, !following);
}

/** Follows a channel from now on, with its videos of the last days. */
async function follow(channel: Channel, sure: boolean, deps: VoicesDeps): Promise<Answer> {
  const { live: { db, now }, fetchText } = deps;
  const person = personFor(channel, deps);
  if (listed(deps).some(({ id, following }) => id === person.id && following)) return { error: 'already', name: person.channel };
  const videos = await latestVideos(channel.channelId, person.id, fetchText);
  if (videos.length === 0) return { error: 'no_videos', name: person.channel };
  const monthly = videosAMonth(videos, now());
  if (!sure && monthly !== null && monthly > MANY_VIDEOS) return { error: 'many_videos', name: person.channel, videosAMonth: monthly };
  putOnList(channel, true, deps);
  saveVideos(db, videos);
  const page = begin(deps);
  return { name: person.channel, waiting: waitingOf({ page, id: person.id }), videosAMonth: monthly, page };
}

/** Follows the channel of a pasted link: one to the channel, or to any of its videos. `sure` also takes one with very many videos. */
export async function addPerson(link: string, { sure = false } = {}, given?: VoicesDeps): Promise<Answer> {
  if (!given && isFixtureMode()) return { error: 'sample' };
  const deps = given ?? voicesDeps();
  const pasted = readPasted(link);
  if (pasted.kind !== 'channel' && pasted.kind !== 'video') return { error: pasted.kind satisfies AddError };
  return orProblem(async () => {
    const channel = pasted.kind === 'channel' ? await findChannel(pasted.path, deps.fetchText) : (await findVideo(pasted.id, deps.fetchText, deps.live.now())).channel;
    return follow(channel, sure, deps);
  });
}

/** The switch beside each person. Off keeps them and what was summarized; on is like adding them now. */
export async function setFollowing(id: string, following: boolean, { sure = false } = {}, given?: VoicesDeps): Promise<Answer> {
  if (!given && isFixtureMode()) return { error: 'sample' };
  const deps = given ?? voicesDeps();
  const person = listed(deps).find((one) => one.id === id);
  if (!person) return { error: 'not_found' };
  if (following && !person.following) return orProblem(() => follow({ channelId: person.channelId, name: person.channel }, sure, deps));
  paused.set(deps.live.db, id, !following);
  return { name: person.channel, waiting: 0, page: begin(deps) };
}

/** Takes someone off the list, or puts them back as they were. Their videos and summaries stay stored, so nothing is paid for twice. */
export function setRemoved(id: string, isRemoved: boolean, given?: VoicesDeps): void {
  if (!given && isFixtureMode()) return;
  const deps = given ?? voicesDeps();
  removed.set(deps.live.db, id, isRemoved);
  startVoices({ changed: true }, deps);
}

/** Adds one video of any age. One that was removed is watched anew, because its summary may have been the reason. Someone who is not in the list yet is added without being followed, so only this video is summarized. */
export async function addVideo(link: string, given?: VoicesDeps): Promise<Answer> {
  if (!given && isFixtureMode()) return { error: 'sample' };
  const deps = given ?? voicesDeps();
  const { live: { db, now }, fetchText } = deps;
  const pasted = readPasted(link);
  if (pasted.kind !== 'video') return { error: pasted.kind === 'channel' ? 'channel_link' : pasted.kind satisfies AddError };
  const { id } = pasted;
  return orProblem(async () => {
    const { title, publishedAt, channel } = await findVideo(id, fetchText, now());
    const person = personFor(channel, deps);
    const isNew = listed(deps).every((one) => one.id !== person.id);
    const wasRemoved = removedVideos.has(db, id);
    if (!isNew && !wasRemoved && isKept(db, id)) return { error: 'already', name: person.channel };
    if (isNew) putOnList(channel, false, deps);
    saveVideos(db, [{ id, personId: person.id, title, publishedAt }]);
    keepVideo(db, id);
    if (wasRemoved) {
      forgetNotes(db, id);
      removedVideos.set(db, id, false);
    }
    const page = begin(deps);
    const read = page.people.find((one) => one.id === person.id)?.videos.find((video) => video.id === id)?.read;
    return { name: person.channel, waiting: read ? 0 : 1, ...(isNew && { isNew }), page };
  });
}

/**
 * Takes one video off the screen, so that it counts nowhere and is not found again, or puts it back as it was.
 * Its summary stays stored for that.
 */
export function setVideoRemoved(id: string, isRemoved: boolean, given?: VoicesDeps): void {
  if (!given && isFixtureMode()) return;
  const deps = given ?? voicesDeps();
  removedVideos.set(deps.live.db, id, isRemoved);
  startVoices({ changed: true }, deps);
}

/** Marks one video as seen by the reader, or not. */
export function setVideoSeen(id: string, isSeen: boolean, given?: VoicesDeps): void {
  if (!given && isFixtureMode()) return;
  seenVideos.set((given ?? voicesDeps()).live.db, id, isSeen);
}
