import { findChannel, findVideo, latestVideos, NotOnYouTubeError, videosAMonth, type Channel } from '@/src/voices/lookup';
import { readPasted } from '@/src/voices/link';
import type { Added, AddError, AddProblem } from '@/src/voices/types';
import { addChannel, isKept, keepVideo, letVideoGo, removeChannel, saveVideos } from '@/src/store/voices';
import { isFixtureMode } from './live';
import { followed, readVoices, setUnfollowed, startVoices, unfollowed, voicesDeps, type VoicesDeps } from './voices';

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

async function follow(channel: Channel, sure: boolean, deps: VoicesDeps): Promise<Answer> {
  const { live: { db, now }, people, fetchText } = deps;
  const listed = followed(deps).find(({ channelId }) => channelId === channel.channelId);
  if (listed) return { error: 'already', name: listed.channel };
  const known = people.find(({ channelId }) => channelId === channel.channelId); // someone of the first list, who was removed
  const id = known?.id ?? channel.channelId;
  const videos = await latestVideos(channel.channelId, id, fetchText);
  if (videos.length === 0) return { error: 'no_videos', name: channel.name };
  const monthly = videosAMonth(videos, now());
  if (!sure && monthly !== null && monthly > MANY_VIDEOS) return { error: 'many_videos', name: channel.name, videosAMonth: monthly };
  if (known) setUnfollowed(db, unfollowed(db).filter((other) => other !== id));
  else addChannel(db, channel);
  saveVideos(db, videos);
  const page = begin(deps);
  return { name: known?.channel ?? channel.name, waiting: waitingOf({ page, id }), videosAMonth: monthly, page };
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

/** The videos and their summaries stay stored, so following the same person again costs nothing for them. */
export function removePerson(id: string, given?: VoicesDeps): void {
  if (!given && isFixtureMode()) return;
  const deps = given ?? voicesDeps();
  const { live: { db }, people } = deps;
  if (people.some((person) => person.id === id)) setUnfollowed(db, [...new Set([...unfollowed(db), id])]);
  else removeChannel(db, id);
  startVoices({ changed: true }, deps);
}

/** Adds one video of someone in the list, of any age. `follow` also follows its channel when it is not in the list. */
export async function addVideo(link: string, { follow: alsoFollow = false } = {}, given?: VoicesDeps): Promise<Answer> {
  if (!given && isFixtureMode()) return { error: 'sample' };
  const deps = given ?? voicesDeps();
  const { live: { db, now }, fetchText } = deps;
  const pasted = readPasted(link);
  if (pasted.kind !== 'video') return { error: pasted.kind === 'channel' ? 'channel_link' : pasted.kind satisfies AddError };
  const { id } = pasted;
  return orProblem(async () => {
    const { title, publishedAt, channel } = await findVideo(id, fetchText, now());
    const ofChannel = () => followed(deps).find(({ channelId }) => channelId === channel.channelId);
    if (!ofChannel()) {
      if (!alsoFollow) return { error: 'unknown_channel', name: channel.name };
      const answer = await follow(channel, true, deps);
      if ('error' in answer) return answer;
    }
    const person = ofChannel()!;
    if (isKept(db, id)) return { error: 'already', name: person.channel };
    saveVideos(db, [{ id, personId: person.id, title, publishedAt }]);
    keepVideo(db, id);
    const page = begin(deps);
    const read = page.people.find((one) => one.id === person.id)?.videos.find((video) => video.id === id)?.read;
    return { name: person.channel, waiting: read ? 0 : 1, page };
  });
}

/** A video that was added by hand goes back to the rule of the last days. */
export function removeVideo(id: string, given?: VoicesDeps): void {
  if (!given && isFixtureMode()) return;
  const deps = given ?? voicesDeps();
  letVideoGo(deps.live.db, id);
  startVoices({ changed: true }, deps);
}
