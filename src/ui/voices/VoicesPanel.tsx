'use client';

import Link from 'next/link';
import { useState, type JSX, type ReactNode } from 'react';
import { formatDate, formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { translateNote } from '@/src/i18n/notes';
import { when } from '@/src/ui/news/Story';
import { LoadingRows, LoadingTitle } from '@/src/ui/shell/LoadingRows';
import { stockPath } from '@/src/ui/shell/paths';
import { LABEL, Sentence, TITLE } from '@/src/ui/shell/type';
import type { Mood, Point, StockTalk, VoicePerson, VoicesPage } from '@/src/voices/types';
import { AddLink, sendLink, type AddKind } from './AddLink';
import { Credit, MOOD_COLOR, Said, type Names } from './parts';
import { useVoices } from './useVoices';

const STOCKS_SHOWN = 8;

function Points({ points, names, empty }: { points: Point[]; names: Names; empty?: string }): JSX.Element {
  if (points.length === 0) return <p className="mt-3 text-muted">{empty}</p>;
  return (
    <ul className="mt-3 space-y-5">
      {points.map(({ text, links }) => (
        <li key={text.en} className="max-w-[62ch]">
          <p className="text-[19px] leading-relaxed"><Said text={text} /></p>
          <p className="mt-1 flex flex-wrap gap-x-4">{links.map((link) => <Credit key={link.url} link={link} names={names} />)}</p>
        </li>
      ))}
    </ul>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }): JSX.Element {
  return (
    <section aria-labelledby={id} className="mt-12 border-t border-line pt-6 md:mt-16">
      <h2 id={id} className={LABEL}>{title}</h2>
      {children}
    </section>
  );
}

/** A stock on one row: the name leads to its page, and beside it is what each person thinks. */
function StockTalkRow({ talk: { ticker, name, opinions }, names }: { talk: StockTalk; names: Names }): JSX.Element {
  const t = useMessages().voices;
  return (
    <li className="grid gap-x-10 gap-y-3 border-t border-line py-6 md:grid-cols-[11rem_minmax(0,1fr)]">
      <Link href={stockPath(ticker)} className="group min-w-0 self-start">
        <Ltr className="block text-[21px] leading-tight font-medium group-hover:underline rtl:text-right">{ticker}</Ltr>
        {name !== ticker && <Ltr className="mt-0.5 block truncate text-[13px] text-muted rtl:text-right">{name}</Ltr>}
      </Link>
      <ul className="grid gap-x-10 gap-y-5 xl:grid-cols-2">
        {opinions.map(({ personId, mood, text, link }) => (
          <li key={personId} className="max-w-[62ch]">
            <p className="leading-relaxed"><span className={`font-semibold ${MOOD_COLOR[mood]}`}>{t.moods[mood]}.</span> <Said text={text} /></p>
            <p className="mt-1"><Credit link={link} names={names} /></p>
          </li>
        ))}
      </ul>
    </li>
  );
}

type Remove = (what: 'people' | 'videos', id: string) => void;
const QUIET_BUTTON = 'min-h-10 cursor-pointer text-sm text-muted hover:text-text';

function PersonPart({ person, page, names, remove }: { person: VoicePerson; page: VoicesPage; names: Names; remove: Remove }): JSX.Element {
  const lang = useLang();
  const t = useMessages().voices;
  const view = page.picture?.people[person.id];
  const stocks = page.stocks.flatMap(({ ticker, opinions }) => {
    const own = opinions.find(({ personId }) => personId === person.id);
    return own ? [{ ticker, mood: own.mood }] : [];
  });
  const parts = view ? [{ title: t.macro, points: view.macro }, { title: t.companies, points: view.companies }].filter(({ points }) => points.length > 0) : [];
  return (
    <li>
      <details className="open:pb-8">
        <summary className="cursor-pointer py-2 text-[19px] hover:text-soft"><h3 className="inline font-medium"><bdi>{person.name[lang]}</bdi></h3></summary>
        <a href={person.url} target="_blank" rel="noopener noreferrer" className="text-sm text-muted underline underline-offset-4 hover:text-text">{t.onYouTube(person.channel)}</a>
        {parts.map(({ title, points }) => (
          <div key={title} className="mt-6">
            <h4 className={LABEL}>{title}</h4>
            <Points points={points} names={names} />
          </div>
        ))}
        {view && parts.length === 0 && <p className="mt-4 text-muted">{t.noOutlook}</p>}
        {stocks.length > 0 && (
          <div className="mt-6">
            <h4 className={LABEL}>{t.stocksOf}</h4>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
              {stocks.map(({ ticker, mood }) => (
                <li key={ticker}>
                  <Link href={stockPath(ticker)} className="inline-flex min-h-8 items-baseline gap-x-1.5 hover:underline">
                    <Ltr className="text-lg font-medium">{ticker}</Ltr>
                    <span className={`text-sm ${MOOD_COLOR[mood]}`}>{t.moods[mood]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {person.videos.length === 0 ? <p className="mt-6 text-sm text-muted">{t.noVideos}</p> : (
          <details className="mt-6">
            <summary className="cursor-pointer text-sm text-muted hover:text-text">{t.videos(person.videos.length)}</summary>
            <ul className="mt-2 space-y-3">
              {person.videos.map((video) => (
                <li key={video.url}>
                  <a href={video.url} target="_blank" rel="noopener noreferrer" dir="ltr" className="block leading-snug hover:underline rtl:text-right">{video.title}</a>
                  <p className="mt-0.5 text-sm text-muted">
                    {video.kept ? formatDate(video.publishedAt, lang) : formatDay(video.publishedAt, lang)}{!video.read && ` · ${t.notRead}`}
                    {video.kept && <> · {t.kept} · <button type="button" onClick={() => remove('videos', video.id)} className="cursor-pointer underline underline-offset-4 hover:text-text">{t.removeVideo}</button></>}
                  </p>
                </li>
              ))}
            </ul>
          </details>
        )}
        <button type="button" onClick={() => remove('people', person.id)} className={`mt-4 ${QUIET_BUTTON}`}>{t.unfollow}</button>
      </details>
    </li>
  );
}

/** What the investors one follows think: together and by stock. The same by person is folded, since it says nothing new. */
export function VoicesPanel(): JSX.Element {
  const lang = useLang();
  const messages = useMessages();
  const t = messages.voices;
  const { page, failed, checkNow, show, remove } = useVoices();
  const [adding, setAdding] = useState<AddKind | null>(null);
  const [removed, setRemoved] = useState<VoicePerson | null>(null);
  const [allStocks, setAllStocks] = useState(false);

  const take: Remove = (what, id) => {
    if (what === 'people') setRemoved(page?.people.find((person) => person.id === id) ?? null);
    void remove(what, id);
  };
  /** The channel is followed again. When that fails, the field for a link opens, where it can be tried by hand. */
  async function restore(person: VoicePerson) {
    const answer = await sendLink('person', person.url, { sure: true }).catch(() => null);
    if (answer && 'page' in answer) show(answer.page);
    else setAdding('person');
  }

  const names: Names = Object.fromEntries(page?.people.map(({ id, name }) => [id, name]) ?? []);
  const picture = page?.picture;
  const stocks = page?.stocks ?? [];
  const nothing = page && !picture && stocks.length === 0;
  const moodCount = (mood: Mood) => Object.values(picture?.people ?? {}).filter((person) => person.mood === mood).length;
  const leaning = page ? t.moodsTitle(moodCount('bullish'), moodCount('mixed'), moodCount('bearish'), page.days) : [];

  return (
    <>
      {/* With something to say, the name of the screen is small and the largest words are how the investors lean. */}
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-6">
        <p className={`flex flex-wrap gap-x-1.5 ${LABEL}`}>
          {leaning.length > 0 && <span role="heading" aria-level={1}>{t.title}</span>}
          {page?.enabled && page.checkedAt && (
            <span className="font-normal tracking-normal">{leaning.length > 0 && <span aria-hidden="true">· </span>}{t.checked(when(page.checkedAt, lang))}</span>
          )}
        </p>
        {page?.enabled && (
          <div className="flex flex-wrap gap-x-6">
            {(['person', 'video'] as const).map((kind) => (
              <button key={kind} type="button" aria-expanded={adding === kind} onClick={() => setAdding(adding === kind ? null : kind)} className="min-h-10 cursor-pointer text-sm font-medium hover:text-soft">
                <span aria-hidden="true">+ </span>{t.add.open[kind]}
              </button>
            ))}
            <button type="button" disabled={page.working} onClick={checkNow} className={`${QUIET_BUTTON} disabled:cursor-default disabled:text-faint`}>
              {page.working ? t.checking : t.checkNow}
            </button>
          </div>
        )}
      </div>
      {adding && <AddLink key={adding} kind={adding} onAdded={show} onClose={() => setAdding(null)} />}
      {leaning.length > 0
        ? <p className={`mt-1.5 max-w-[20em] ${TITLE} lg:text-[48px]`}><Sentence pieces={leaning} /></p>
        : (
          // Hidden while the first answer is on its way, so that one title does not replace another before the eyes.
          <div className="relative mt-1.5">
            {!page && !failed && <LoadingTitle />}
            <h1 className={`${TITLE} lg:text-[48px] ${page || failed ? '' : 'invisible'}`}>{t.title}</h1>
          </div>
        )}
      {page && <p className="mt-4 max-w-[60ch] text-[17px] text-muted">{t.intro(page.days)}</p>}

      {failed && <p role="alert" className="mt-8 text-warn">{t.failed}</p>}
      {!page && !failed && <><p className="sr-only">{messages.loading}</p><LoadingRows className="mt-10" /></>}
      {page?.note && <p role="status" className="mt-8 whitespace-pre-line text-warn">{translateNote(page.note, lang)}</p>}
      {page?.working && (
        <div role="status" className="mt-8">
          <p>{t.working(page.waiting)}</p>
          {page.waiting > 0 && <p className="mt-1 text-sm text-muted">{t.workingNote}</p>}
        </div>
      )}
      {page?.enabled && !page.working && page.waiting > 0 && <p className="mt-8 text-sm text-muted">{t.waiting(page.waiting)}</p>}
      {nothing && page.enabled && !page.working && <p className="mt-8 text-lg">{t.empty}</p>}

      {page && picture && (
        <Section id="voices-together" title={t.together}>
          <dl className="mt-6 grid grid-cols-2 gap-x-10 gap-y-5 md:flex md:flex-wrap md:gap-x-16" aria-label={t.onMarket}>
            {page.people.filter(({ id }) => picture.people[id]).map(({ id, name }) => (
              <div key={id}>
                <dt className="text-sm text-muted">{name[lang]}</dt>
                <dd className={`text-[17px] font-semibold ${MOOD_COLOR[picture.people[id].mood]}`}>{t.moods[picture.people[id].mood]}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-10 grid gap-x-16 gap-y-10 lg:grid-cols-2">
            <div>
              <h3 className={LABEL}>{t.agree}</h3>
              <Points points={picture.agree} names={names} empty={t.noAgree} />
            </div>
            <div>
              <h3 className={LABEL}>{t.disagree}</h3>
              <Points points={picture.disagree} names={names} empty={t.noDisagree} />
            </div>
          </div>
        </Section>
      )}

      {stocks.length > 0 && (
        <Section id="voices-stocks" title={t.stocks}>
          <ul className="mt-4">
            {(allStocks ? stocks : stocks.slice(0, STOCKS_SHOWN)).map((talk) => <StockTalkRow key={talk.ticker} talk={talk} names={names} />)}
          </ul>
          {stocks.length > STOCKS_SHOWN && (
            <button type="button" onClick={() => setAllStocks(!allStocks)} className="mt-1 cursor-pointer py-2 text-sm text-muted hover:text-text">
              {allStocks ? messages.showFewer : messages.showMore(stocks.length - STOCKS_SHOWN)}
            </button>
          )}
        </Section>
      )}

      {page && (
        <Section id="voices-each" title={t.each}>
          <ul className="mt-4 space-y-2">
            {page.people.map((person) => <PersonPart key={person.id} person={person} page={page} names={names} remove={take} />)}
          </ul>
          {page.people.length === 0 && <p className="mt-3 text-muted">{t.nobody}</p>}
          {removed && page.people.every(({ id }) => id !== removed.id) && (
            <p role="status" className="mt-6 flex flex-wrap items-center gap-x-4 text-sm text-muted">
              {t.unfollowed(removed.channel)}
              <button type="button" onClick={() => { void restore(removed); }} className="min-h-10 cursor-pointer text-text underline decoration-rule underline-offset-4 hover:decoration-text">{t.undo}</button>
            </p>
          )}
        </Section>
      )}
      {!nothing && page && <p className="mt-16 max-w-[70ch] text-[13px] text-faint">{t.madeBy}</p>}
    </>
  );
}
