// @vitest-environment node
import { findChannel, findVideo, latestVideos, NotOnYouTubeError, publishedIn, videosAMonth } from './lookup';

const NOW = new Date('2026-12-25T10:00:00Z');
const UC = 'UCrGLm-Drgv0vbbemwwHeXJw';
const CHANNEL = `<meta property="og:title" content="Couch &amp; Investor"><script>{"externalId":"${UC}"}</script>`;
const refuse = (status: number) => async () => { throw new Error(`www.youtube.com answered ${status}`); };

test('finds the id and the name of a channel on its page', async () => {
  const fetchText = vi.fn(async (url: string) => { void url; return CHANNEL; });
  expect(await findChannel('@כסף', fetchText)).toEqual({ channelId: UC, name: 'Couch & Investor' });
  expect(fetchText.mock.calls[0][0]).toBe('https://www.youtube.com/@%D7%9B%D7%A1%D7%A3?hl=en');
  await expect(findChannel('@nobody', refuse(404))).rejects.toThrow(NotOnYouTubeError);
  await expect(findChannel('@busy', refuse(503))).rejects.not.toThrow(NotOnYouTubeError);
  await expect(findChannel('@other', async () => '<html></html>')).rejects.toThrow();
});

test('a channel without a list of regular videos has none', async () => {
  expect(await latestVideos(UC, 'a', refuse(404))).toEqual([]);
  await expect(latestVideos(UC, 'a', refuse(500))).rejects.toThrow();
});

test('how many videos a month a channel publishes', () => {
  const at = (day: string) => ({ id: day, personId: 'a', title: day, publishedAt: `${day}T10:00:00Z` });
  expect(videosAMonth([at('2026-12-25'), at('2026-12-20'), at('2026-12-10')], NOW)).toBe(6);
  expect(videosAMonth([at('2026-12-25'), at('2026-12-25'), at('2026-12-25')], NOW)).toBe(90);
  expect(videosAMonth([at('2026-12-25')], NOW)).toBeNull();
});

test.each([
  ['"publishDate":"2026-11-20T14:00:59-08:00"', '2026-11-20T22:00:59.000Z'], ['"dateText":{"simpleText":"Nov 20, 2026"}', '2026-11-20T00:00:00.000Z'],
  ['"dateText":{"simpleText":"Streamed live on Nov 3, 2026"}', '2026-11-03T00:00:00.000Z'], ['"dateText":{"simpleText":"Premiered 5 hours ago"}', NOW.toISOString()],
  ['<html></html>', null],
])('the day in %s', (html, day) => { expect(publishedIn(html, NOW)).toBe(day); });

test('describes a video, also when its first address does not open', async () => {
  const fetchText = async (url: string) => {
    if (url.includes('/oembed')) return JSON.stringify({ title: 'A video', author_url: 'https://www.youtube.com/@CouchInvestor' });
    if (url.includes('/watch')) throw new Error('fetch failed');
    return url.includes('/shorts/') ? '"dateText":{"simpleText":"Nov 20, 2026"}' : CHANNEL;
  };
  expect(await findVideo('0fmjqAjptKk', fetchText, NOW)).toEqual({ title: 'A video', publishedAt: '2026-11-20T00:00:00.000Z', channel: { channelId: UC, name: 'Couch & Investor' } });
  await expect(findVideo('0fmjqAjptKk', refuse(401), NOW)).rejects.toThrow(NotOnYouTubeError);
});
