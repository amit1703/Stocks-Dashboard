// @vitest-environment node
import { readPasted } from './link';

const ID = '0fmjqAjptKk';
const UC = 'UCrGLm-Drgv0vbbemwwHeXJw';

test.each([
  ['https://www.youtube.com/@CouchInvestor', '@CouchInvestor'], ['youtube.com/@CouchInvestor/videos?view=0', '@CouchInvestor'],
  ['  "https://m.youtube.com/@CouchInvestor"  ', '@CouchInvestor'], ['\u200fhttps://www.youtube.com/@CouchInvestor\u200f', '@CouchInvestor'],
  ['@CouchInvestor', '@CouchInvestor'], ['https://www.youtube.com/@%D7%9B%D7%A1%D7%A3', '@כסף'],
  [`https://www.youtube.com/channel/${UC}`, `channel/${UC}`], [UC, `channel/${UC}`],
  ['https://www.youtube.com/c/JosephCarlsonShow', 'c/JosephCarlsonShow'], ['https://www.youtube.com/JosephCarlsonShow', 'JosephCarlsonShow'],
])('a channel: %s', (text, path) => { expect(readPasted(text)).toEqual({ kind: 'channel', path }); });

test.each([
  `https://www.youtube.com/watch?v=${ID}`, `https://www.youtube.com/watch?app=desktop&v=${ID}&t=75s`, `https://youtu.be/${ID}?si=abc`, `youtu.be/${ID}`,
  `https://www.youtube.com/shorts/${ID}`, `https://www.youtube.com/live/${ID}?feature=share`, `https://www.youtube.com/watch?v=${ID}&list=PL123`,
])('a video: %s', (text) => { expect(readPasted(text)).toEqual({ kind: 'video', id: ID }); });

test.each([
  ['https://www.youtube.com/playlist?list=PL123', 'playlist'], ['https://x.com/amit', 'other_site'], ['https://youtube.com.evil.com/@a', 'other_site'],
  ['Couch Investor', 'no_link'], ['CouchInvestor', 'no_link'], ['', 'no_link'], ['https://www.youtube.com/', 'no_link'],
  ['https://www.youtube.com/feed/subscriptions', 'no_link'], ['https://www.youtube.com/watch?v=short', 'no_link'],
])('something else: %s', (text, kind) => { expect(readPasted(text)).toEqual({ kind }); });
