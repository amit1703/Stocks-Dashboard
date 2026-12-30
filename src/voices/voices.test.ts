// @vitest-environment node
import type { Prompt } from '@/src/news/gemini';
import { feedUrl, parseVideoFeed, videoUrl } from './feed';
import { hasHebrew, withHebrew } from './hebrew';
import { PEOPLE } from './people';
import { drawPicture, type ReadVideo } from './picture';
import { secondsOf, watchVideo } from './watch';

// Shortened from YouTube's feed of Couch Investor on December 25, 2026.
const FEED = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
 <title>Videos</title><published>2021-10-13T07:10:08+00:00</published>
 <entry><id>yt:video:0fmjqAjptKk</id><yt:videoId>0fmjqAjptKk</yt:videoId><title>A &amp; B</title>
  <published>2026-12-24T19:00:25+00:00</published><updated>2026-12-25T07:01:47+00:00</updated></entry>
 <entry><yt:videoId>bad</yt:videoId><title>No id</title><published>2026-12-24T19:00:25+00:00</published></entry>
</feed>`;

test('reads the videos of a feed, and leaves out what is not one', () => {
  expect(parseVideoFeed(FEED, 'neil')).toEqual([{ id: '0fmjqAjptKk', personId: 'neil', title: 'A & B', publishedAt: '2026-12-24T19:00:25.000Z' }]);
  expect(parseVideoFeed('<feed><title>Videos</title></feed>', 'neil')).toEqual([]);
  expect(() => parseVideoFeed('<html></html>', 'neil')).toThrow();
});

test('asks for regular videos only, and links to a moment', () => {
  expect(feedUrl('UCabc')).toBe('https://www.youtube.com/feeds/videos.xml?playlist_id=UULFabc');
  expect(videoUrl('x', 75)).toBe('https://www.youtube.com/watch?v=x&t=75s');
  expect(videoUrl('x', null)).toBe('https://www.youtube.com/watch?v=x');
});

test('every person in the list has an id of their own and a channel', () => {
  expect(new Set(PEOPLE.map(({ id }) => id)).size).toBe(PEOPLE.length);
  for (const { channelId } of PEOPLE) expect(channelId).toMatch(/^UC[\w-]{22}$/);
});

test.each([['4:05', 245], ['1:02:03', 3723], ['00:00', 0], ['soon', null], ['4:75', null], ['', null]])('the moment %s is %s', (at, seconds) => {
  expect(secondsOf(at)).toBe(seconds);
});

const text = (en: string) => ({ en, he: `עברית ${en}` });
const video = { id: '0fmjqAjptKk', personId: 'neil', title: 'Title', publishedAt: '2026-12-24T19:00:25.000Z' };

test('takes notes of a video, and drops what cannot be a US ticker, repeats, empty texts and Hebrew that is not Hebrew', async () => {
  const stock = (ticker: string, en = 'Cheap') => ({ ticker, name: ticker, mood: 'bullish', text: text(en), at: '2:00' });
  const generate = vi.fn(async (prompt: Prompt) => {
    void prompt;
    return {
      mood: 'bullish', macro: [{ text: text('Rates fall'), at: '1:00' }, { text: { en: 'Only English', he: 'Only English' }, at: '1:00' }, { text: { en: '', he: '' }, at: '1:00' }], companies: [],
      stocks: [stock('$nvda'), stock('NVDA', 'Again'), stock('BRK.B'), stock('005930.KS'), stock('')],
    };
  });
  const notes = await watchVideo(video, PEOPLE[0], generate);
  expect(generate.mock.calls[0][0]).toMatchObject({ video: 'https://www.youtube.com/watch?v=0fmjqAjptKk', system: expect.stringContaining('Neil Rozenbaum') });
  expect(notes.macro).toEqual([{ text: text('Rates fall'), at: 60 }, { text: { en: 'Only English', he: '' }, at: 60 }]);
  expect(notes.stocks.map(({ ticker, text: { en } }) => [ticker, en])).toEqual([['NVDA', 'Cheap'], ['BRK-B', 'Cheap']]);
});

test('takes the summary of a video, and keeps the notes when there is none', async () => {
  const answer = { mood: 'none', macro: [], companies: [], stocks: [] };
  expect((await watchVideo(video, PEOPLE[0], async () => ({ ...answer, summary: text('About chips') }))).summary).toEqual(text('About chips'));
  expect((await watchVideo(video, PEOPLE[0], async () => ({ ...answer, summary: { en: 'About chips', he: 'About chips' } }))).summary).toEqual({ en: 'About chips', he: '' });
  expect(await watchVideo(video, PEOPLE[0], async () => answer)).toEqual(answer);
});

// Google refused the schema of the picture on December 30, 2026: "too many states for serving", because of limits inside limits.
test('the schemas have no lengths, and that of the picture does not grow with the people', async () => {
  const answer = { agree: [], disagree: [], people: [], mood: 'none', macro: [], companies: [], stocks: [] };
  const generate = vi.fn(async (prompt: Prompt) => { void prompt; return answer; });
  const notes = { mood: 'none' as const, macro: [], companies: [], stocks: [] };
  await watchVideo(video, PEOPLE[0], generate);
  await drawPicture([{ ...video, notes }], new Date(), generate);
  await drawPicture(PEOPLE.map(({ id }) => ({ ...video, personId: id, notes })), new Date(), generate);
  const [watching, ofOne, ofAll] = generate.mock.calls.map(([{ schema }]) => JSON.stringify(schema));
  expect(watching + ofAll).not.toMatch(/maxItems|minItems/);
  expect(ofAll).toBe(ofOne);
});

test('an answer of another shape is refused', async () => {
  await expect(watchVideo(video, PEOPLE[0], async () => ({ mood: 'happy' }))).rejects.toThrow();
});

test('the picture keeps only points with their videos, their figures, and enough people', async () => {
  const read = (id: string, personId: string, en: string): ReadVideo => ({
    id, personId, title: `Title ${id}`, publishedAt: '2026-12-20T00:00:00.000Z',
    notes: { mood: 'bullish', macro: [{ text: text(en), at: null }], companies: [], stocks: [] },
  });
  const videos = [read('a', 'neil', 'Rates fall by 2%'), read('b', 'nate-endicott', 'Rates fall')];
  const picture = await drawPicture(videos, new Date('2026-12-25'), async () => ({
    agree: [
      { text: text('Both see lower rates'), videos: [1, 2, 9] }, { text: text('Only one'), videos: [1, 1] },
      { text: text('Rates fall by 7%'), videos: [1, 2] }, { text: text('Nowhere'), videos: [] },
    ],
    disagree: [],
    people: [
      { id: 'p1', mood: 'bullish', macro: [{ text: text('Down 2%'), videos: [1] }, { text: text('Of another'), videos: [2] }], companies: [] },
      { id: 'stranger', mood: 'bearish', macro: [], companies: [] },
    ],
  }));
  expect(picture.agree.map((point) => [point.text.en, point.links.map(({ personId }) => personId)])).toEqual([['Both see lower rates', ['neil', 'nate-endicott']]]);
  expect(Object.keys(picture.people)).toEqual(['neil']);
  expect(picture.people.neil.macro.map((point) => point.text.en)).toEqual(['Down 2%']);
});

test.each([['המניה זולה', true], ['מחזיק את Nvidia ואת Palantir', true], ['The stock is cheap', false], ['', false]])('Hebrew: %s', (he, expected) => {
  expect(hasHebrew({ en: 'x', he })).toBe(expected);
});

test('only texts whose Hebrew is missing are translated, and those still in English are asked for once more', async () => {
  const answers = [[{ number: 2, he: 'ריבית יורדת' }, { number: 3, he: 'Still English' }], [{ number: 3, he: 'Still English' }]];
  const generate = vi.fn(async (prompt: Prompt): Promise<unknown> => { void prompt; return { items: answers.shift() }; });
  const texts = [{ en: 'Cheap', he: 'זול' }, { en: 'Rates fall', he: 'Rates fall' }, { en: 'Up', he: '' }];
  expect(await withHebrew(texts, PEOPLE, generate)).toEqual([texts[0], { en: 'Rates fall', he: 'ריבית יורדת' }, { en: 'Up', he: '' }]);
  expect(generate.mock.calls.map(([{ input }]) => (input as { items: unknown }).items)).toEqual([[{ number: 2, text: 'Rates fall' }, { number: 3, text: 'Up' }], [{ number: 3, text: 'Up' }]]);
  await withHebrew([texts[0]], PEOPLE, generate);
  expect(generate).toHaveBeenCalledTimes(2);
});
