// @vitest-environment node
import type { Prompt } from '@/src/news/gemini';
import { putCached } from '@/src/store/cache';
import { openDb } from '@/src/store/db';
import { replaceTickers } from '@/src/store/tickers';
import { listVideos } from '@/src/store/voices';
import { PEOPLE } from '@/src/voices/people';
import type { Added } from '@/src/voices/types';
import type { LiveDeps } from './live';
import { readVoices, startVoices, voicesOnStock, type VoicesDeps } from './voices';
import { addPerson, addVideo, setFollowing, setRemoved, setVideoRemoved } from './voicesList';

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });

const DAY = 24 * 60 * 60 * 1000;
const [NEIL, AMIT] = PEOPLE;
const NEW = 'UCaaaaaaaaaaaaaaaaaaaaaa';
const link = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/** YouTube with the channel of Neil, which has an old video, and one that is not in the list. */
function setup({ newVideos = [1, 3, 20] }: { newVideos?: number[] } = {}) {
  let time = Date.parse('2026-12-25T10:00:00Z');
  const now = () => new Date(time);
  const ago = (days: number) => new Date(Date.parse('2026-12-25T10:00:00Z') - days * DAY).toISOString();
  const db = openDb(':memory:');
  replaceTickers(db, [{ ticker: 'NVDA', cik: '1', name: 'NVIDIA' }]);
  putCached(db, 'sec-tickers', 'all', 1, now());
  const videos = [
    { id: 'neil_newest', channel: NEIL.channelId, days: 2 }, { id: 'neil_oldest', channel: NEIL.channelId, days: 35 },
    ...newVideos.map((days, i) => ({ id: `new_${String(i).padStart(7, '0')}`, channel: NEW, days })),
  ];
  const pageOf = (channelId: string, name: string) => `<meta property="og:title" content="${name}">"externalId":"${channelId}"`;
  const fetchText = vi.fn(async (url: string): Promise<string> => {
    const { pathname, searchParams } = new URL(url);
    if (pathname === '/feeds/videos.xml') {
      // Like YouTube, the feed of Neil no longer has his old video.
      const own = videos.filter(({ id, channel }) => channel.slice(2) === searchParams.get('playlist_id')!.slice(4) && id !== 'neil_oldest');
      return `<feed>${own.map(({ id, days }) => `<entry><yt:videoId>${id}</yt:videoId><title>${id}</title><published>${ago(days)}</published></entry>`).join('')}</feed>`;
    }
    if (pathname === '/oembed') {
      const video = videos.find(({ id }) => searchParams.get('url')!.endsWith(id));
      if (!video) throw new Error('www.youtube.com answered 400');
      return JSON.stringify({ title: video.id, author_url: `https://www.youtube.com/channel/${video.channel}` });
    }
    if (pathname === '/watch') return `"publishDate":"${ago(videos.find(({ id }) => id === searchParams.get('v'))!.days)}"`;
    if (pathname === `/channel/${NEW}` || pathname === '/@NewOne') return pageOf(NEW, 'New One');
    if (pathname === `/channel/${NEIL.channelId}` || pathname === '/@CouchInvestor') return pageOf(NEIL.channelId, 'Couch Investor');
    throw new Error('www.youtube.com answered 404');
  });
  const generate = vi.fn(async ({ video, input }: Prompt): Promise<unknown> => {
    if (video) return { mood: 'bullish', macro: [], companies: [], stocks: [{ ticker: 'NVDA', name: 'NVIDIA', mood: 'bullish', text: { en: video.slice(-11), he: 'דעה' }, at: '' }] };
    const { people, videos: read } = input as { people: { id: string }[]; videos: { number: number; person: string }[] };
    return {
      agree: [{ text: { en: 'Together', he: 'יחד' }, videos: read.map(({ number }) => number) }], disagree: [],
      people: people.map(({ id }) => ({
        id, mood: 'bullish', companies: [], macro: [{ text: { en: 'Own', he: 'שלו' }, videos: read.filter(({ person }) => person === id).map(({ number }) => number) }],
      })),
    };
  });
  const deps = { live: { db, now, hasSecContact: true } as unknown as LiveDeps, fetchText, generate, people: [NEIL, AMIT], videosADay: Infinity, rest: async () => {} } satisfies VoicesDeps;
  const settle = async () => { await startVoices({}, deps).done; return readVoices(deps); };
  const watched = () => generate.mock.calls.flatMap(([{ video }]) => (video ? [video.slice(-11)] : []));
  const upload = (id: string, channel: string, days: number) => { videos.push({ id, channel, days }); };
  return { deps, db, upload, generate, watched, settle, wait: (days: number) => { time += days * DAY; } };
}

test('a pasted channel is followed at once, like those of the first list', async () => {
  const { deps, settle, watched } = setup();
  await settle();
  const answer = await addPerson('https://www.youtube.com/@NewOne', {}, deps);
  expect(answer).toMatchObject({ name: 'New One', waiting: 2, videosAMonth: 5 });
  expect((answer as Added).page.people.map(({ channel }) => channel)).toEqual(['Couch Investor', 'Basis Points', 'New One']);
  const page = await settle();
  expect(page.waiting).toBe(0);
  expect(watched()).toEqual(['neil_newest', 'new_0000000', 'new_0000001']);
  expect(Object.keys(page.picture!.people)).toContain(NEW);
  expect(voicesOnStock('NVDA', deps).map(({ name }) => name.he)).toContain('New One');
  expect(await addPerson('@NewOne', {}, deps)).toEqual({ error: 'already', name: 'New One' });
});

test('the link of a video leads to its channel', async () => {
  const { deps } = setup();
  expect(await addPerson(link('new_0000000'), {}, deps)).toMatchObject({ name: 'New One' });
});

test('a channel with very many videos is added only after the reader saw what it costs', async () => {
  const { deps } = setup({ newVideos: [0, 0, 1, 1, 2, 2, 3, 3] });
  expect(await addPerson('@NewOne', {}, deps)).toEqual({ error: 'many_videos', name: 'New One', videosAMonth: 80 });
  expect(readVoices(deps).people).toHaveLength(2);
  expect(await addPerson('@NewOne', { sure: true }, deps)).toMatchObject({ waiting: 8 });
});

test.each([
  ['Couch Investor', 'no_link'], ['https://x.com/someone', 'other_site'], ['https://www.youtube.com/@nobody', 'not_found'], [link('nosuchvideo'), 'not_found'],
])('says what is wrong with %s', async (text, error) => {
  expect(await addPerson(text, {}, setup().deps)).toEqual({ error });
});

test('says when a channel has no regular videos, and when YouTube does not answer', async () => {
  const { deps } = setup({ newVideos: [] });
  expect(await addPerson('@NewOne', {}, deps)).toEqual({ error: 'no_videos', name: 'New One' });
  expect(await addPerson('@NewOne', {}, { ...deps, fetchText: async () => { throw new Error('offline'); } })).toEqual({ error: 'unavailable' });
});

test('someone who is removed leaves every part of the screen, and comes back without paying again', async () => {
  const { deps, settle, watched, wait } = setup();
  await addPerson('@NewOne', {}, deps);
  await settle();
  setRemoved(NEIL.id, true, deps);
  // Also before the picture is written again.
  expect(readVoices(deps).picture).toMatchObject({ agree: [], people: { [NEW]: {} } });
  const without = await settle();
  expect(without.people.map(({ id }) => id)).toEqual([AMIT.id, NEW]);
  expect(without.stocks[0].opinions.map(({ personId }) => personId)).toEqual([NEW]);
  expect(Object.keys(without.picture!.people)).toEqual([NEW]);
  setRemoved(NEW, true, deps);
  wait(1);
  expect((await settle()).people.map(({ id }) => id)).toEqual([AMIT.id]);

  const before = watched().length;
  expect(await addPerson('https://www.youtube.com/@CouchInvestor', {}, deps)).toMatchObject({ name: 'Couch Investor', waiting: 0 });
  expect((await settle()).people.map(({ id }) => id)).toEqual([NEIL.id, AMIT.id]);
  setRemoved(NEW, false, deps); // undone
  expect((await settle()).people.map(({ id }) => id)).toEqual([NEIL.id, AMIT.id, NEW]);
  expect(watched()).toHaveLength(before);
});

test('an old video is added under its investor, stays with time, and can be removed', async () => {
  const { deps, settle, watched, wait } = setup();
  await settle();
  expect(await addVideo(link('neil_oldest'), deps)).toMatchObject({ name: 'Couch Investor', waiting: 1 });
  const page = await settle();
  expect(page.people[0].videos.map(({ id, kept, read }) => [id, kept, read])).toEqual([['neil_newest', undefined, true], ['neil_oldest', true, true]]);
  expect(page.picture!.people[NEIL.id].macro[0].links.map(({ kept }) => kept)).toEqual([undefined, true]);
  expect(page.stocks[0].opinions[0].text.en).toBe('neil_newest'); // the newest opinion counts
  expect(await addVideo(link('neil_oldest'), deps)).toEqual({ error: 'already', name: 'Couch Investor' });

  wait(100);
  const later = await settle();
  expect(later.people[0].videos.map(({ id }) => id)).toEqual(['neil_oldest']);
  expect(later.stocks[0].opinions[0].text.en).toBe('neil_oldest');
  expect(voicesOnStock('NVDA', deps)[0]).toMatchObject({ latest: { text: { en: 'neil_oldest' } }, earlier: [] });

  setVideoRemoved('neil_oldest', true, deps);
  expect((await settle()).people[0].videos).toEqual([]);
  setVideoRemoved('neil_oldest', false, deps); // undone
  expect((await settle()).people[0].videos.map(({ id, kept, read }) => [id, kept, read])).toEqual([['neil_oldest', true, true]]);
  expect(watched().filter((id) => id === 'neil_oldest')).toHaveLength(1);
});

test('a removed video counts nowhere and is not found again, and its link has it watched anew', async () => {
  const { deps, upload, settle, watched, wait } = setup();
  upload('neil_second', NEIL.channelId, 3);
  await settle();
  setVideoRemoved('neil_newest', true, deps);
  const [first] = readVoices(deps).people; // at once, before the picture is written again
  expect(first.videos.map(({ id }) => id)).toEqual(['neil_second']);
  expect(readVoices(deps).picture).toMatchObject({ agree: [], people: { [NEIL.id]: { macro: [] } } });
  const page = await settle();
  expect(page.stocks[0].opinions[0].text.en).toBe('neil_second');
  expect(page.picture!.people[NEIL.id].macro[0].links.map(({ title }) => title)).toEqual(['neil_second']);
  expect(voicesOnStock('NVDA', deps)[0]).toMatchObject({ latest: { text: { en: 'neil_second' } }, earlier: [] });

  // Not by the check of the channel, and not by following them again.
  wait(1);
  await settle();
  await setFollowing(NEIL.id, false, {}, deps);
  await setFollowing(NEIL.id, true, {}, deps);
  expect((await settle()).people[0].videos.map(({ id }) => id)).toEqual(['neil_second']);
  expect(watched()).toEqual(['neil_newest', 'neil_second']);

  expect(await addVideo(link('neil_newest'), deps)).toMatchObject({ waiting: 1 });
  expect((await settle()).people[0].videos.map(({ id, read }) => [id, read])).toEqual([['neil_newest', true], ['neil_second', true]]);
  expect(watched()).toEqual(['neil_newest', 'neil_second', 'neil_newest']);
});

test('without the only video of someone nothing of them stays in the picture', async () => {
  const { deps, settle } = setup();
  await addPerson('@NewOne', {}, deps);
  await settle();
  setVideoRemoved('neil_newest', true, deps);
  expect(Object.keys(readVoices(deps).picture!.people)).toEqual([NEW]);
  expect(Object.keys((await settle()).picture!.people)).toEqual([NEW]);
});

test('a video counts for 30 days, is what was said earlier until 90, and is then deleted and never paid for again', async () => {
  const { deps, db, settle, watched, wait } = setup();
  await addVideo(link('neil_oldest'), deps);
  await settle();
  wait(27); // 29 days old
  const page = await settle();
  expect(page.people[0].videos.map(({ id }) => id)).toEqual(['neil_newest', 'neil_oldest']);
  expect(page.stocks[0].opinions[0].text.en).toBe('neil_newest');
  const onStock = () => voicesOnStock('NVDA', deps).map(({ latest, earlier }) => [latest?.text.en, earlier.map(({ text }) => text.en)]);
  expect(onStock()).toEqual([['neil_newest', ['neil_oldest']]]);

  wait(2);
  await settle(); // YouTube still lists it
  expect(readVoices(deps).people[0].videos.map(({ id }) => id)).toEqual(['neil_oldest']); // added by hand, so it stays
  expect(onStock()).toEqual([['neil_oldest', ['neil_newest']]]); // what was added by hand still counts
  setVideoRemoved('neil_oldest', true, deps);
  expect(onStock()).toEqual([[undefined, ['neil_newest']]]);
  setVideoRemoved('neil_oldest', false, deps);

  const summaries = () => listVideos(db, new Date(0)).filter(({ notes }) => notes).map(({ id }) => id);
  wait(58); // 89 days old
  await settle();
  expect(summaries()).toEqual(['neil_newest', 'neil_oldest']);
  wait(2);
  await settle();
  await settle();
  expect(summaries()).toEqual(['neil_oldest']);
  expect(onStock()).toEqual([['neil_oldest', []]]);
  expect(readVoices(deps).waiting).toBe(0);
  await setFollowing(NEIL.id, false, {}, deps);
  await setFollowing(NEIL.id, true, {}, deps);
  await settle();
  expect(watched().sort()).toEqual(['neil_newest', 'neil_oldest']);
});

test('the model is told that a video is older', async () => {
  const { deps, settle, generate } = setup();
  await addVideo(link('neil_oldest'), deps);
  await settle();
  const { input } = generate.mock.calls.map(([prompt]) => prompt).filter(({ video }) => !video).at(-1)!;
  expect(input).toMatchObject({ today: '2026-12-25', videos: [{ date: '2026-12-23' }, { date: '2026-11-20', older: true }] });
});

test('a video that was added by hand does not wait for the daily limit', async () => {
  const { deps, settle } = setup();
  const limited = { ...deps, videosADay: 1 };
  await startVoices({}, limited).done;
  await addVideo(link('neil_oldest'), limited);
  await startVoices({}, limited).done;
  expect(readVoices(limited).waiting).toBe(0);
  await settle();
});

test('a video of someone who is not in the list adds them without following, so only that video is summarized', async () => {
  const { deps, settle, watched, wait } = setup();
  await settle();
  expect(await addVideo(link('new_0000002'), deps)).toMatchObject({ name: 'New One', waiting: 1, isNew: true });
  const page = await settle();
  expect(page.people[2]).toMatchObject({ id: NEW, following: false, videos: [{ id: 'new_0000002', read: true }] });
  expect(Object.keys(page.picture!.people)).toContain(NEW);
  wait(1);
  await settle();
  expect(watched()).toEqual(['neil_newest', 'new_0000002']);
  // Following them later, by the switch or by a link, brings the last days.
  expect(await addPerson('@NewOne', {}, deps)).toMatchObject({ waiting: 2 });
  expect((await settle()).people[2]).toMatchObject({ following: true });
  expect(watched()).toHaveLength(4);
  expect(await addVideo('https://www.youtube.com/@NewOne', deps)).toEqual({ error: 'channel_link' });
});

test('with the switch off nothing new is summarized, and what was said stays', async () => {
  const { deps, upload, settle, watched, wait } = setup();
  await settle();
  expect(await setFollowing(NEIL.id, false, {}, deps)).toMatchObject({ name: 'Couch Investor' });
  upload('neil_later1', NEIL.channelId, 1);
  wait(1);
  const off = await settle();
  expect(off.waiting).toBe(0);
  expect(off.people[0]).toMatchObject({ following: false, videos: [{ id: 'neil_newest' }] });
  expect(off.stocks[0].opinions).toHaveLength(1);
  wait(20);
  expect((await settle()).people[0].videos.map(({ id }) => id)).toEqual(['neil_newest']); // until its 30 days are over
  wait(10);
  expect(await settle()).toMatchObject({ stocks: [], waiting: 0 });
  expect(watched()).toEqual(['neil_newest']);
});

test('the switch turns on with the last days, and asks first about a channel with very many videos', async () => {
  const { deps, settle, watched } = setup({ newVideos: [0, 0, 1, 1, 2, 2, 3, 3] });
  await addVideo(link('new_0000000'), deps);
  await settle();
  expect(await setFollowing(NEW, true, {}, deps)).toEqual({ error: 'many_videos', name: 'New One', videosAMonth: 80 });
  expect(readVoices(deps).people[2].following).toBe(false);
  expect(await setFollowing(NEW, true, { sure: true }, deps)).toMatchObject({ waiting: 7 });
  await settle();
  expect(watched()).toHaveLength(9);
  expect(await setFollowing('nobody', true, {}, deps)).toEqual({ error: 'not_found' });
});

test('an old video of someone new counts on the page of a stock too, with its own date', async () => {
  const { deps, settle } = setup({ newVideos: [150] });
  await addVideo(link('new_0000000'), deps);
  const page = await settle();
  expect(page.stocks[0].opinions.map(({ personId }) => personId)).toContain(NEW);
  expect(voicesOnStock('NVDA', deps).find(({ person }) => person === NEW)?.latest).toMatchObject({ mood: 'bullish', link: { publishedAt: '2026-07-28T10:00:00.000Z', kept: true } });
});
