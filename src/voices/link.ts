/** What a pasted text points to. `channel` holds the path of the channel's page, such as "@CouchInvestor" or "channel/UC…". */
export type Pasted = { kind: 'channel'; path: string } | { kind: 'video'; id: string } | { kind: 'playlist' | 'other_site' | 'no_link' };

const VIDEO_ID = /^[\w-]{11}$/;
const HOSTS = /^(?:(?:www|m|music)\.)?youtube(?:-nocookie)?\.com$/;
// First parts of an address on YouTube that are not the name of a channel.
const PAGES = new Set(['', 'feed', 'results', 'account', 'premium', 'gaming', 'hashtag', 'post', 'clip', 'redirect', 'attribution_link']);

function decoded(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

/** Reads a link to a channel or to a video in any of YouTube's forms, with or without https, and also a bare @handle. */
export function readPasted(text: string): Pasted {
  // A copied link can come with quotes, brackets or the invisible marks of a right-to-left text.
  const pasted = text.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().replace(/^["'<(]+|["'>),.]+$/g, '');
  if (/^@[^\s/?#]+$/.test(pasted)) return { kind: 'channel', path: pasted };
  if (/^UC[\w-]{22}$/.test(pasted)) return { kind: 'channel', path: `channel/${pasted}` };
  if (/\s/.test(pasted) || !/^(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?:[/?#]|$)/i.test(pasted)) return { kind: 'no_link' };

  let url: URL;
  try {
    url = new URL(/^https?:/i.test(pasted) ? pasted : `https://${pasted}`);
  } catch {
    return { kind: 'no_link' };
  }
  const [first = '', second = ''] = url.pathname.split('/').filter(Boolean).map(decoded);
  const video = (id: string): Pasted => (VIDEO_ID.test(id) ? { kind: 'video', id } : { kind: 'no_link' });
  if (url.hostname === 'youtu.be') return video(first);
  if (!HOSTS.test(url.hostname)) return { kind: 'other_site' };
  if (first === 'watch') return video(url.searchParams.get('v') ?? '');
  if (['shorts', 'live', 'embed', 'v'].includes(first)) return video(second);
  if (first === 'playlist') return { kind: 'playlist' };
  if (['channel', 'c', 'user'].includes(first)) return second ? { kind: 'channel', path: `${first}/${second}` } : { kind: 'no_link' };
  return PAGES.has(first) ? { kind: 'no_link' } : { kind: 'channel', path: first };
}
