'use client';

import Link from 'next/link';
import { useState, type JSX, type ReactNode } from 'react';
import { isolateLatin } from '@/src/i18n/bidi';
import { formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { translateNote } from '@/src/i18n/notes';
import { when } from '@/src/ui/news/Story';
import { stockPath } from '@/src/ui/shell/paths';
import type { Mood, Point, StockTalk, Text, VideoLink, VoicePerson, VoicesPage } from '@/src/voices/types';
import { useVoices } from './useVoices';

const STOCKS_SHOWN = 8;
const MOOD_COLOR: Record<Mood, string> = { bullish: 'text-pos', bearish: 'text-neg', mixed: 'text-warn', none: 'text-muted' };

type Names = Record<string, Text>;

function Said({ text }: { text: Text }): JSX.Element {
  const lang = useLang();
  return <>{lang === 'he' ? isolateLatin(text.he) : text.en}</>;
}

/** Who said it and when, as a link to the video. */
function Credit({ link, names }: { link: VideoLink; names: Names }): JSX.Element {
  const lang = useLang();
  const t = useMessages().voices;
  const name = names[link.personId]?.[lang] ?? '';
  return (
    <a
      href={link.url} title={link.title} aria-label={t.watch(name, link.title)} target="_blank" rel="noopener noreferrer"
      className="inline-block text-sm text-muted underline decoration-panel-border underline-offset-4 hover:text-text"
    >
      <bdi>{name}</bdi>, {formatDay(link.publishedAt, lang)}
    </a>
  );
}

function Points({ points, names, empty }: { points: Point[]; names: Names; empty?: string }): JSX.Element {
  if (points.length === 0) return <p className="mt-3 text-muted">{empty}</p>;
  return (
    <ul className="mt-3 space-y-5">
      {points.map(({ text, links }) => (
        <li key={text.en} className="max-w-[62ch]">
          <p className="text-lg leading-relaxed"><Said text={text} /></p>
          <p className="mt-1 flex flex-wrap gap-x-4">{links.map((link) => <Credit key={link.url} link={link} names={names} />)}</p>
        </li>
      ))}
    </ul>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }): JSX.Element {
  return (
    <section aria-labelledby={id} className="mt-16">
      <h2 id={id} className="text-3xl font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

/** A stock on one row: the name leads to its page, and beside it is what each person thinks. */
function StockTalkRow({ talk: { ticker, name, opinions }, names }: { talk: StockTalk; names: Names }): JSX.Element {
  const t = useMessages().voices;
  return (
    <li className="grid gap-x-10 gap-y-3 py-6 md:grid-cols-[11rem_minmax(0,1fr)]">
      <Link href={stockPath(ticker)} className="group min-w-0 self-start">
        <Ltr className="block text-2xl leading-tight font-medium group-hover:underline rtl:text-right">{ticker}</Ltr>
        {name !== ticker && <Ltr className="block truncate text-sm text-muted rtl:text-right">{name}</Ltr>}
      </Link>
      <ul className="grid gap-x-10 gap-y-5 xl:grid-cols-2">
        {opinions.map(({ personId, mood, text, link }) => (
          <li key={personId} className="max-w-[62ch]">
            <p className="leading-relaxed"><span className={`font-medium ${MOOD_COLOR[mood]}`}>{t.moods[mood]}.</span> <Said text={text} /></p>
            <p className="mt-1"><Credit link={link} names={names} /></p>
          </li>
        ))}
      </ul>
    </li>
  );
}

function PersonPart({ person, page, names }: { person: VoicePerson; page: VoicesPage; names: Names }): JSX.Element {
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
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="text-2xl font-semibold tracking-tight">{person.name[lang]}</h3>
        {view && <span className={MOOD_COLOR[view.mood]}>{t.moods[view.mood]}</span>}
        <a href={person.url} target="_blank" rel="noopener noreferrer" className="text-sm text-muted underline underline-offset-4 hover:text-text">{t.onYouTube(person.channel)}</a>
      </div>
      {parts.map(({ title, points }) => (
        <div key={title} className="mt-6">
          <h4 className="text-sm font-medium text-muted">{title}</h4>
          <Points points={points} names={names} />
        </div>
      ))}
      {view && parts.length === 0 && <p className="mt-4 text-muted">{t.noOutlook}</p>}
      {stocks.length > 0 && (
        <div className="mt-6">
          <h4 className="text-sm font-medium text-muted">{t.stocksOf}</h4>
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
                <p className="mt-0.5 text-sm text-muted">{formatDay(video.publishedAt, lang)}{!video.read && ` · ${t.notRead}`}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

/** What the investors one follows think: together, by stock, and each one alone. */
export function VoicesPanel(): JSX.Element {
  const lang = useLang();
  const messages = useMessages();
  const t = messages.voices;
  const { page, failed, checkNow } = useVoices();
  const [allStocks, setAllStocks] = useState(false);

  const names: Names = Object.fromEntries(page?.people.map(({ id, name }) => [id, name]) ?? []);
  const picture = page?.picture;
  const stocks = page?.stocks ?? [];
  const nothing = page && !picture && stocks.length === 0;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{t.title}</h1>
        {page?.enabled && (
          <p className="flex items-center gap-4 text-sm text-muted">
            {page.checkedAt && <span>{t.checked(when(page.checkedAt, lang))}</span>}
            <button
              type="button" disabled={page.working} onClick={checkNow}
              className="min-h-10 cursor-pointer rounded-full bg-panel px-5 text-text hover:bg-panel-border disabled:cursor-default disabled:text-muted"
            >
              {page.working ? t.checking : t.checkNow}
            </button>
          </p>
        )}
      </div>
      {page && <p className="mt-2 max-w-[60ch] text-muted">{t.intro(page.days)}</p>}

      {failed && <p role="alert" className="mt-8 text-warn">{t.failed}</p>}
      {!page && !failed && <p className="mt-8 text-muted">{messages.loading}</p>}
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
                <dd className={`text-xl font-medium ${MOOD_COLOR[picture.people[id].mood]}`}>{t.moods[picture.people[id].mood]}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-10 grid gap-x-16 gap-y-10 lg:grid-cols-2">
            <div>
              <h3 className="text-xl font-medium">{t.agree}</h3>
              <Points points={picture.agree} names={names} empty={t.noAgree} />
            </div>
            <div>
              <h3 className="text-xl font-medium">{t.disagree}</h3>
              <Points points={picture.disagree} names={names} empty={t.noDisagree} />
            </div>
          </div>
        </Section>
      )}

      {stocks.length > 0 && (
        <Section id="voices-stocks" title={t.stocks}>
          <ul className="mt-2">
            {(allStocks ? stocks : stocks.slice(0, STOCKS_SHOWN)).map((talk) => <StockTalkRow key={talk.ticker} talk={talk} names={names} />)}
          </ul>
          {stocks.length > STOCKS_SHOWN && (
            <button type="button" onClick={() => setAllStocks(!allStocks)} className="cursor-pointer py-2 text-sm text-muted underline hover:text-text">
              {allStocks ? messages.showFewer : messages.showMore(stocks.length - STOCKS_SHOWN)}
            </button>
          )}
        </Section>
      )}

      {page && (
        <Section id="voices-each" title={t.each}>
          <ul className="mt-8 grid gap-x-16 gap-y-14 lg:grid-cols-2">
            {page.people.map((person) => <PersonPart key={person.id} person={person} page={page} names={names} />)}
          </ul>
        </Section>
      )}
      {!nothing && page && <p className="mt-16 max-w-[70ch] text-sm text-muted">{t.madeBy}</p>}
    </>
  );
}
