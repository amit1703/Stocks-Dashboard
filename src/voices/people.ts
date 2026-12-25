import type { Channel } from './lookup';
import type { Text } from './types';

export interface Person {
  id: string;          // stored with every video, so do not change it
  name: Text;
  speaker: string;     // who is meant when several people talk in a video
  channel: string;     // the name of the YouTube channel
  handle?: string;     // youtube.com/@handle
  channelId: string;   // starts with UC; in the source of the channel's page, as "externalId"
}

/** Someone whose channel was added on the screen. The id cannot change, so the videos stay with their person. */
export const personOf = ({ channelId, name }: Channel): Person => ({
  id: channelId, name: { en: name, he: name }, speaker: `the host of the YouTube channel "${name}"`, channel: name, channelId,
});

export const channelUrl = ({ handle, channelId }: Person) => `https://www.youtube.com/${handle ? `@${handle}` : `channel/${channelId}`}`;

/**
 * The investors that the Investors screen starts with. Others are added and removed on the screen itself. Edit freely. Each new video is one request to Gemini, and
 * only the regular videos of a channel are read: no Shorts and no live streams.
 */
export const PEOPLE: Person[] = [
  {
    id: 'neil', name: { en: 'Neil', he: 'ניל' }, speaker: 'Neil Rozenbaum, the host of Couch Investor',
    channel: 'Couch Investor', handle: 'CouchInvestor', channelId: 'UCrGLm-Drgv0vbbemwwHeXJw',
  },
  {
    // His own channel is nearly all live streams of many hours, so his weekly podcast stands for him.
    id: 'amit-kukreja', name: { en: 'Amit Kukreja', he: 'עמית קוקרג׳ה' }, speaker: 'Amit Kukreja, one of the hosts of Basis Points',
    channel: 'Basis Points', handle: 'basispointpodcast', channelId: 'UCbLnGi1DOeB9TLZ-MoheK2Q',
  },
  {
    id: 'nate-endicott', name: { en: 'Nate Endicott', he: 'נייט אנדיקוט' }, speaker: 'Nate Endicott, the host of the channel',
    channel: 'Endicott Invests', handle: 'endicottinvests', channelId: 'UCgYKMfmLTViSE7Qj0Mj_Mhw',
  },
  {
    id: 'tannor-manson', name: { en: 'Tannor Manson', he: 'טנור מנסון' }, speaker: 'Tannor Manson, the host of Future Investing',
    channel: 'Future Investing', handle: 'futurenvesting', channelId: 'UCvWx0-NX-9qVLCSW9yjdX-g',
  },
];
