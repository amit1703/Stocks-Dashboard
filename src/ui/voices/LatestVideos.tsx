import Link from 'next/link';
import { useState, type JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { when } from '@/src/ui/news/Story';
import { stockPath } from '@/src/ui/shell/paths';
import type { LatestVideo } from '@/src/voices/types';
import { MOOD_COLOR, Said, type Names } from './parts';

const AT_FIRST = 7;

function Row({ video, names, markSeen }: { video: LatestVideo; names: Names; markSeen: (id: string, seen: boolean) => void }): JSX.Element {
  const lang = useLang();
  const messages = useMessages().voices;
  const t = messages.latest;
  const { id, seen, said, state } = video;
  const open = { target: '_blank', rel: 'noopener noreferrer', onClick: () => { if (!seen) markSeen(id, true); } };
  return (
    <li className="grid gap-x-10 gap-y-1 border-t border-line py-5 md:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="flex flex-wrap items-baseline gap-x-3 text-sm text-muted md:block">
        <p className={`text-base font-medium ${seen ? '' : 'text-text'}`}><bdi>{names[video.personId]?.[lang] ?? ''}</bdi></p>
        <p>{when(video.publishedAt, lang)}</p>
        <button
          type="button" aria-pressed={seen} aria-label={t.seenOf(video.title)} onClick={() => markSeen(id, !seen)}
          className="min-h-10 cursor-pointer hover:text-text"
        >
          {seen ? <><span aria-hidden="true">✓ </span>{t.seen}</> : <span className="underline decoration-rule underline-offset-4">{t.markSeen}</span>}
        </button>
      </div>
      <div className="max-w-[62ch]">
        <h3>
          <a href={video.url} {...open} dir="auto" className={`block text-[19px] leading-snug hover:underline ${lang === 'he' ? 'text-right' : 'text-left'} ${seen ? 'text-muted' : 'font-medium'}`}>{video.title}</a>
        </h3>
        {said.length === 1 && !said[0].url && <p className="mt-2 leading-relaxed text-soft"><Said text={said[0].text} /></p>}
        {said.some(({ url }) => url) && (
          <ul className="mt-2 list-disc space-y-1 ps-5 leading-relaxed text-soft">
            {said.map(({ text, url }) => <li key={text.en}><a href={url ?? video.url} {...open} className="hover:underline"><Said text={text} /></a></li>)}
          </ul>
        )}
        {said.length === 0 && <p className="mt-2 text-sm text-muted">{state === 'read' ? t.nothing : t[state]}</p>}
        {video.stocks.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-x-5">
            {video.stocks.map(({ ticker, mood }) => (
              <li key={ticker}>
                <Link href={stockPath(ticker)} className="inline-flex min-h-8 items-baseline gap-x-1.5 hover:underline">
                  <Ltr className="font-medium">{ticker}</Ltr>
                  <span className={`text-sm ${MOOD_COLOR[mood]}`}>{messages.moods[mood]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

/** The newest videos of everyone, each with its summary, so that one sees what is new and what was not watched yet. */
export function LatestVideos({ videos, checkedAt, names, markSeen }: { videos: LatestVideo[]; checkedAt: string | null; names: Names; markSeen: (id: string, seen: boolean) => void }): JSX.Element {
  const lang = useLang();
  const t = useMessages().voices.latest;
  const [all, setAll] = useState(false);
  const shown = all ? videos : videos.slice(0, AT_FIRST);
  const more = videos.length - AT_FIRST;
  return (
    <>
      <p className="mt-1 text-sm text-muted">{t.unseen(shown.filter(({ seen }) => !seen).length)}{checkedAt && ` ${t.checked(when(checkedAt, lang))}`}</p>
      <ul className="mt-4 border-b border-line">
        {shown.map((video) => <Row key={video.id} video={video} names={names} markSeen={markSeen} />)}
      </ul>
      {more > 0 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-2 min-h-10 cursor-pointer text-sm font-medium hover:text-soft">{all ? t.fewer : t.more(more)}</button>
      )}
    </>
  );
}
