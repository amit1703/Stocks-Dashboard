// @vitest-environment node
import type { Prompt } from '@/src/news/gemini';
import { putCached } from '@/src/store/cache';
import { openDb } from '@/src/store/db';
import { replaceTickers } from '@/src/store/tickers';
import { PEOPLE } from '@/src/voices/people';
import type { Added } from '@/src/voices/types';
import type { LiveDeps } from './live';
import { readVoices, startVoices, voicesOnStock, type VoicesDeps } from './voices';
import { addPerson, addVideo, removePerson, removeVideo } from './voicesList';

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
  return { deps, db, generate, watched, settle, wait: (days: number) => { time += days * DAY; } };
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
  removePerson(NEIL.id, deps);
  // Also before the picture is written again.
  expect(readVoices(deps).picture).toMatchObject({ agree: [], people: { [NEW]: {} } });
  const without = await settle();
  expect(without.people.map(({ id }) => id)).toEqual([AMIT.id, NEW]);
  expect(without.stocks[0].opinions.map(({ personId }) => personId)).toEqual([NEW]);
  expect(Object.keys(without.picture!.people)).toEqual([NEW]);
  removePerson(NEW, deps);
  wait(1);
  expect((await settle()).people.map(({ id }) => id)).toEqual([AMIT.id]);

  const before = watched().length;
  expect(await addPerson('https://www.youtube.com/@CouchInvestor', {}, deps)).toMatchObject({ name: 'Couch Investor', waiting: 0 });
  expect((await settle()).people.map(({ id }) => id)).toEqual([NEIL.id, AMIT.id]);
  expect(watched()).toHaveLength(before);
});

test('an old video is added under its investor, stays with time, and can be removed', async () => {
  const { deps, settle, watched, wait } = setup();
  await settle();
  expect(await addVideo(link('neil_oldest'), {}, deps)).toMatchObject({ name: 'Couch Investor', waiting: 1 });
  const page = await settle();
  expect(page.people[0].videos.map(({ id, kept, read }) => [id, kept, read])).toEqual([['neil_newest', undefined, true], ['neil_oldest', true, true]]);
  expect(page.picture!.people[NEIL.id].macro[0].links.map(({ kept }) => kept)).toEqual([undefined, true]);
  expect(page.stocks[0].opinions[0].text.en).toBe('neil_newest'); // the newest opinion counts
  expect(await addVideo(link('neil_oldest'), {}, deps)).toEqual({ error: 'already', name: 'Couch Investor' });

  wait(100);
  const later = await settle();
  expect(later.people[0].videos.map(({ id }) => id)).toEqual(['neil_oldest']);
  expect(later.stocks[0].opinions[0].text.en).toBe('neil_oldest');
  expect(voicesOnStock('NVDA', deps)[0].opinions).toHaveLength(1);

  removeVideo('neil_oldest', deps);
  expect((await settle()).people[0].videos).toEqual([]);
  expect(await addVideo(link('neil_oldest'), {}, deps)).toMatchObject({ waiting: 0 });
  await settle();
  expect(watched().filter((id) => id === 'neil_oldest')).toHaveLength(1);
});

test('the model is told that a video is older', async () => {
  const { deps, settle, generate } = setup();
  await addVideo(link('neil_oldest'), {}, deps);
  await settle();
  const { input } = generate.mock.calls.map(([prompt]) => prompt).filter(({ video }) => !video).at(-1)!;
  expect(input).toMatchObject({ today: '2026-12-25', videos: [{ date: '2026-12-23' }, { date: '2026-11-20', older: true }] });
});

test('a video that was added by hand does not wait for the daily limit', async () => {
  const { deps, settle } = setup();
  const limited = { ...deps, videosADay: 1 };
  await startVoices({}, limited).done;
  await addVideo(link('neil_oldest'), {}, limited);
  await startVoices({}, limited).done;
  expect(readVoices(limited).waiting).toBe(0);
  await settle();
});

test('a video of someone who is not in the list can bring its channel along', async () => {
  const { deps, settle } = setup();
  expect(await addVideo(link('new_0000002'), {}, deps)).toEqual({ error: 'unknown_channel', name: 'New One' });
  expect(await addVideo(link('new_0000002'), { follow: true }, deps)).toMatchObject({ name: 'New One', waiting: 1 });
  expect((await settle()).people[2].videos).toHaveLength(3);
  expect(await addVideo('https://www.youtube.com/@NewOne', {}, deps)).toEqual({ error: 'channel_link' });
});
