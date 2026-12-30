// @vitest-environment node
import { LIMIT_REACHED } from '@/src/ai/spending';
import { GeminiError, NOT_HEBREW, SpendingLimitError, type Prompt } from '@/src/news/gemini';
import { putCached } from '@/src/store/cache';
import { openDb } from '@/src/store/db';
import { getNewsState, setNewsState } from '@/src/store/news';
import { replaceTickers } from '@/src/store/tickers';
import { listVideos, saveNotes } from '@/src/store/voices';
import { PEOPLE } from '@/src/voices/people';
import type { Picture } from '@/src/voices/types';
import type { LiveDeps } from './live';
import { readVoices, startVoices, voicesOnStock, type VoicesDeps } from './voices';
import { setVideoSeen } from './voicesList';

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}); });

const HOUR = 60;
const [NEIL, AMIT] = PEOPLE;
const text = (en: string) => ({ en, he: `עברית ${en}` });
const idOf = (n: number) => `video${String(n).padStart(6, '0')}`;

function setup() {
  let time = Date.parse('2026-12-25T10:00:00Z');
  const db = openDb(':memory:');
  const now = () => new Date(time);
  replaceTickers(db, [{ ticker: 'NVDA', cik: '1', name: 'NVIDIA' }]);
  putCached(db, 'sec-tickers', 'all', 1, now());
  const uploads = new Map<string, { id: string; at: string }[]>();
  const upload = (person: typeof NEIL, n: number, at = now().toISOString()) => {
    uploads.set(person.channelId.slice(2), [{ id: idOf(n), at }, ...(uploads.get(person.channelId.slice(2)) ?? [])]);
  };
  const fetchText = vi.fn(async (url: string) => `<feed>${(uploads.get(url.split('UULF')[1]) ?? [])
    .map(({ id, at }) => `<entry><yt:videoId>${id}</yt:videoId><title>Title ${id}</title><published>${at}</published></entry>`).join('')}</feed>`);
  // Answers like the model: the same opinion for every video, and one point of agreement.
  const generate = vi.fn(async ({ video, input }: Prompt): Promise<unknown> => (video ? {
    mood: 'bullish', macro: [], companies: [],
    stocks: [{ ticker: 'NVDA', name: 'NVIDIA', mood: 'bullish', text: text(video.slice(-2)), at: '1:00' }, { ticker: 'ZZZZ', name: 'None', mood: 'bullish', text: text('Not real'), at: '' }],
  } : { agree: [{ text: text('Together'), videos: (input as { videos: { number: number }[] }).videos.map(({ number }) => number) }], disagree: [], people: [] }));
  const deps = { live: { db, now, hasSecContact: true } as unknown as LiveDeps, fetchText, generate, people: [NEIL, AMIT], videosADay: Infinity, rest: async () => {} } satisfies VoicesDeps;
  const run = async (force = false, over: Partial<VoicesDeps> = {}) => {
    await startVoices({ force }, { ...deps, ...over }).done;
    return readVoices({ ...deps, ...over });
  };
  const watched = () => generate.mock.calls.flatMap(([{ video }]) => (video ? [video.slice(-11)] : []));
  return { deps, upload, run, generate, fetchText, watched, wait: (minutes: number) => { time += minutes * 60_000; } };
}

test('a new video is found by itself, and is watched only once', async () => {
  const { upload, run, watched, wait, generate } = setup();
  upload(NEIL, 1);
  upload(AMIT, 2);
  const first = await run();
  expect(first).toMatchObject({ enabled: true, working: false, waiting: 0, picture: { agree: [{ text: { en: 'Together' } }] } });
  expect(watched().sort()).toEqual([idOf(1), idOf(2)]);
  wait(30);
  await run();
  expect(generate).toHaveBeenCalledTimes(3); // two videos and one picture
  upload(NEIL, 3);
  wait(30);
  await run();
  expect(watched().at(-1)).toBe(idOf(3));
  expect(generate).toHaveBeenCalledTimes(5);
});

test('the channels are not asked again before half an hour, except by the button', async () => {
  const { run, fetchText, wait } = setup();
  await run();
  wait(10);
  await run();
  expect(fetchText).toHaveBeenCalledTimes(2);
  await run(true);
  expect(fetchText).toHaveBeenCalledTimes(4);
});

test('two callers share one round', async () => {
  const { deps, upload, watched } = setup();
  upload(NEIL, 1);
  await Promise.all([startVoices({}, deps).done, startVoices({}, deps).done]);
  expect(watched()).toHaveLength(1);
});

test('a stock shows the newest opinion of each person, and only when the ticker exists', async () => {
  const { upload, run } = setup();
  upload(NEIL, 11, '2026-12-23T00:00:00Z');
  upload(NEIL, 12, '2026-12-24T00:00:00Z');
  upload(AMIT, 13, '2026-12-22T00:00:00Z');
  const { stocks } = await run();
  expect(stocks.map(({ ticker, opinions }) => [ticker, opinions.map((o) => [o.personId, o.text.en, o.link.url.endsWith('&t=60s')])]))
    .toEqual([['NVDA', [[NEIL.id, '12', true], [AMIT.id, '13', true]]]]);
});

test('videos of a break are caught up, up to ten days back', async () => {
  const { upload, run, watched } = setup();
  upload(NEIL, 1, '2026-12-14T00:00:00Z');
  upload(NEIL, 2, '2026-12-16T00:00:00Z');
  expect((await run()).people[0].videos).toHaveLength(1);
  expect(watched()).toEqual([idOf(2)]);
});

test('without a limit all videos are summarized at once', async () => {
  const { upload, run } = setup();
  for (let n = 1; n <= 14; n++) upload(NEIL, n, `2026-12-24T${String(n).padStart(2, '0')}:00:00Z`);
  const page = await run();
  expect(page.waiting).toBe(0);
  expect(page.note).toBeUndefined();
});

test('with a limit many videos are spread over days, the newest first', async () => {
  const { upload, run: runWith, watched, wait } = setup();
  const run = () => runWith(false, { videosADay: 12 });
  for (let n = 1; n <= 14; n++) upload(NEIL, n, `2026-12-24T${String(n).padStart(2, '0')}:00:00Z`);
  const first = await run();
  expect(first).toMatchObject({ waiting: 2, note: expect.stringContaining('tomorrow') });
  expect(first.picture).not.toBeNull();
  expect(watched()[0]).toBe(idOf(14));
  wait(12 * HOUR);
  expect(await run()).toMatchObject({ waiting: 2 });
  wait(13 * HOUR);
  const last = await run();
  expect(last.waiting).toBe(0);
  expect(last.note).toBeUndefined();
});

test('when the limit of Gemini is used up it says so, waits, and goes on by itself', async () => {
  const { upload, run, generate, wait } = setup();
  upload(NEIL, 1);
  generate.mockRejectedValueOnce(new GeminiError('The Gemini limit is used up for now. Try again later.'));
  expect(await run()).toMatchObject({ waiting: 1, note: expect.stringContaining('limit') });
  wait(10);
  await run();
  expect(generate).toHaveBeenCalledTimes(1);
  wait(25);
  const later = await run();
  expect(later.waiting).toBe(0);
  expect(later.note).toBeUndefined();
});

test('a video that fails does not hold up the others, and is tried again later and less often', async () => {
  const { upload, run, generate, watched, wait } = setup();
  upload(NEIL, 1, '2026-12-24T00:00:00Z');
  upload(NEIL, 2, '2026-12-25T00:00:00Z');
  const answer = generate.getMockImplementation()!;
  generate.mockImplementation(async (prompt) => {
    if (prompt.video?.endsWith(idOf(2))) throw new GeminiError('Gemini gave no usable answer.');
    return answer(prompt);
  });
  expect(await run()).toMatchObject({ waiting: 1 });
  const tries = () => watched().filter((id) => id === idOf(2)).length;
  wait(31);
  await run();
  expect(tries()).toBe(2);
  wait(31);
  await run();
  expect(tries()).toBe(2);
  await run(true);
  expect(tries()).toBe(3);
});

test('a refused key stops the round', async () => {
  const { upload, run, generate } = setup();
  upload(NEIL, 1);
  upload(NEIL, 2);
  generate.mockRejectedValue(new GeminiError('Gemini did not accept the key. Check GEMINI_API_KEY in .env.local.'));
  expect(await run()).toMatchObject({ waiting: 2, note: expect.stringContaining('GEMINI_API_KEY') });
  expect(generate).toHaveBeenCalledTimes(1);
});

test('a channel that does not answer is named as a problem, and the others go on', async () => {
  const { upload, run, fetchText } = setup();
  upload(AMIT, 2);
  const answer = fetchText.getMockImplementation()!;
  fetchText.mockImplementation(async (url) => { if (url === fetchText.mock.calls[0][0]) throw new Error('offline'); return answer(url); });
  expect(await run()).toMatchObject({ waiting: 0, note: 'Some channels could not be checked.' });
});

test('without a key the videos are listed, and a note says what to add', async () => {
  const { upload, run } = setup();
  upload(NEIL, 1);
  const page = await run(false, { generate: null });
  expect(page).toMatchObject({ enabled: false, waiting: 1, note: expect.stringContaining('GEMINI_API_KEY') });
  expect(page.people[0].videos).toHaveLength(1);
});

test('the page of a stock shows up to six opinions of each person, also older ones, without asking Gemini', async () => {
  const { deps, upload, run, generate, wait } = setup();
  for (const n of [11, 12, 13, 14, 15, 16, 17]) upload(NEIL, n, `2026-12-${n + 7}T00:00:00Z`);
  upload(AMIT, 18, '2026-12-19T00:00:00Z');
  await run();
  const calls = generate.mock.calls.length;
  wait(20 * 24 * HOUR);
  const people = voicesOnStock('NVDA', deps);
  expect(people.map(({ person, latest, earlier }) => [person, latest?.text.en, earlier.map(({ text: { en } }) => en)])).toEqual([[NEIL.id, '17', ['16', '15', '14', '13', '12']], [AMIT.id, '18', []]]);
  expect(voicesOnStock('AMD', deps)).toEqual([]);
  expect(generate).toHaveBeenCalledTimes(calls);
  wait(75 * 24 * HOUR);
  expect(voicesOnStock('NVDA', deps)).toEqual([]);
});

test('Hebrew that came in English is written again without watching the video again, also in what is already stored', async () => {
  const { deps, upload, run, generate, watched, wait } = setup();
  upload(NEIL, 1);
  await run();
  // As it was stored before this was checked.
  const [{ id, notes }] = listVideos(deps.live.db, new Date(0));
  notes!.stocks[0].text.he = 'In English';
  saveNotes(deps.live.db, id, notes!);
  const { picture } = getNewsState<{ picture: Picture }>(deps.live.db, 'voices:picture')!;
  setNewsState(deps.live.db, 'voices:picture', { key: 'old', picture });

  const answer = generate.getMockImplementation()!;
  generate.mockImplementation(async (prompt) => {
    const { items } = prompt.input as { items?: { number: number }[] };
    return items ? { items: items.map(({ number }) => ({ number, he: 'תרגום' })) } : answer(prompt);
  });
  wait(31);
  expect((await run()).stocks[0].opinions[0].text.he).toBe('תרגום');
  expect(watched()).toHaveLength(1);
  const calls = generate.mock.calls.length;
  wait(31);
  await run();
  expect(generate).toHaveBeenCalledTimes(calls);
});

test('when no Hebrew can be had, English is not stored as Hebrew, and it is not asked for again and again', async () => {
  const { upload, run, generate, watched, wait } = setup();
  upload(NEIL, 1);
  const answer = generate.getMockImplementation()!;
  const english = (value: unknown): unknown => JSON.parse(JSON.stringify(value).replaceAll('עברית ', 'English '));
  generate.mockImplementation(async (prompt) => {
    const { items } = prompt.input as { items?: { number: number }[] };
    return items ? { items: items.map(({ number }) => ({ number, he: 'English' })) } : english(await answer(prompt));
  });
  const page = await run();
  expect(page.stocks[0].opinions[0].text).toEqual({ en: '01', he: '' });
  expect(page).toMatchObject({ picture: null, note: NOT_HEBREW });
  const translations = () => generate.mock.calls.filter(([{ input }]) => (input as { items?: { text: string }[] }).items?.some((item) => item.text === '01')).length;
  expect(translations()).toBe(2);
  wait(31);
  await run();
  expect(watched()).toHaveLength(1);
  expect(translations()).toBe(2);
});

test('at the spending limit the videos wait, the page says why, and what was read stays', async () => {
  const { upload, run, wait, generate, watched } = setup();
  const answer = generate.getMockImplementation()!;
  upload(NEIL, 1);
  await run();
  upload(NEIL, 2);
  generate.mockRejectedValue(new SpendingLimitError());
  wait(30);
  for (let i = 0; i < 3; i++) {
    expect(await run(false, { videosADay: 2 })).toMatchObject({ waiting: 1, note: LIMIT_REACHED, stocks: [{ ticker: 'NVDA' }] });
  }
  // A higher limit takes effect at once, and what was held back does not count towards the videos of the day.
  generate.mockImplementation(answer);
  const after = await run(false, { videosADay: 2 });
  expect(after.waiting).toBe(0);
  expect(after.note).toBeUndefined();
  expect(watched().at(-1)).toBe(idOf(2));
});

test('Hebrew that the spending limit held back is written once there is room, and the page says why it is missing', async () => {
  const { deps, upload, run, generate } = setup();
  const answer = generate.getMockImplementation()!;
  upload(NEIL, 1);
  await run();
  const [{ id, notes }] = listVideos(deps.live.db, new Date(0));
  notes!.stocks[0].text.he = '';
  saveNotes(deps.live.db, id, notes!);
  generate.mockRejectedValue(new SpendingLimitError());
  expect((await run()).note).toBe(LIMIT_REACHED);
  generate.mockImplementation(async (prompt) => ('items' in (prompt.input as object) ? { items: [{ number: 1, he: 'עברית' }] } : answer(prompt)));
  expect((await run()).stocks[0].opinions[0].text.he).toBe('עברית');
});

test('when only the picture fails, new videos go on, and the page says that the picture is an older one', async () => {
  const { upload, run, generate, watched, wait } = setup();
  const answer = generate.getMockImplementation()!;
  upload(NEIL, 1);
  upload(AMIT, 4);
  await run();
  generate.mockImplementation(async (prompt) => {
    if (!prompt.video) throw new GeminiError('Gemini gave no usable answer.');
    return answer(prompt);
  });
  const pictures = () => generate.mock.calls.filter(([{ video }]) => !video).length;
  upload(NEIL, 2);
  wait(30);
  const failed = await run();
  expect(failed).toMatchObject({ waiting: 0, note: expect.stringContaining('older one'), picture: { agree: [{ text: { en: 'Together' } }] } });
  upload(NEIL, 3);
  wait(29);
  const tried = pictures();
  expect(await run()).toMatchObject({ waiting: 0, note: expect.stringContaining('older one') });
  expect(watched().at(-1)).toBe(idOf(3));
  expect(pictures()).toBe(tried);
  generate.mockImplementation(answer);
  wait(30);
  expect((await run()).note).toBeUndefined();
});

test('the newest videos of everyone are listed with what is said, also those without a summary yet', async () => {
  const { deps, upload, run, generate } = setup();
  upload(NEIL, 11, '2026-12-22T00:00:00Z');
  upload(AMIT, 12, '2026-12-23T00:00:00Z');
  upload(NEIL, 13, '2026-12-24T00:00:00Z');
  const answer = generate.getMockImplementation()!;
  generate.mockImplementation(async (prompt) => {
    if (prompt.video?.endsWith('13')) throw new GeminiError('Gemini gave no usable answer.');
    return { ...await answer(prompt) as object, ...(prompt.video?.endsWith('12') && { summary: text('What it is about') }) };
  });
  await run();
  setVideoSeen(idOf(12), true, deps);
  expect(readVoices(deps).latest.map(({ id, personId, state, seen, said, stocks }) => [id, personId, state, seen, said.map((one) => [one.text.en, one.url?.split('&')[1]]), stocks.map(({ ticker }) => ticker)])).toEqual([
    [idOf(13), NEIL.id, 'failed', false, [], []],
    [idOf(12), AMIT.id, 'read', true, [['What it is about', undefined]], ['NVDA']],
    [idOf(11), NEIL.id, 'read', false, [['11', 't=60s'], ['Not real', undefined]], ['NVDA']], // notes without a summary: their points
  ]);
  setVideoSeen(idOf(12), false, deps);
  expect(readVoices(deps).latest[1].seen).toBe(false);
});
