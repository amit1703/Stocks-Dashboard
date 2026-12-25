'use client';

import Link from 'next/link';
import { Fragment, useState, type JSX } from 'react';
import { formatDate, formatDay } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Ltr } from '@/src/i18n/Ltr';
import { stockPath } from '@/src/ui/shell/paths';
import type { Mood, StockTalk, VideoLink, VoicePerson, VoicesPage } from '@/src/voices/types';
import { Credit, MOOD_COLOR, Said, type Names } from './parts';

const STOCKS_SHOWN = 10;
const MARK: Record<Mood, string> = { bullish: '▲', mixed: '◆', bearish: '▼', none: '–' };

/** A mood as a mark and a word, with the day it was said. On a phone the word is only read aloud. */
function MoodCell({ mood, link }: { mood: Mood | undefined; link?: VideoLink }): JSX.Element {
  const lang = useLang();
  const t = useMessages().voices;
  if (!mood || mood === 'none') return <td className="px-1 py-3.5 text-center text-faint md:text-start"><span aria-hidden="true">–</span><span className="sr-only">{t.moods.none}</span></td>;
  return (
    <td className={`px-1 py-2.5 text-center font-semibold whitespace-nowrap md:text-start ${MOOD_COLOR[mood]}`}>
      <span aria-hidden="true" className="text-base md:me-1.5 md:text-[11px]">{MARK[mood]}</span>
      <span className="sr-only md:not-sr-only">{t.moods[mood]}</span>
      {link && <span className="block text-[11px] leading-tight font-normal text-muted md:mt-0.5 md:text-xs">{link.kept ? formatDate(link.publishedAt, lang) : formatDay(link.publishedAt, lang)}</span>}
    </td>
  );
}

/** Why each one thinks so, with the videos. As wide as what is seen of the table, also when the table is wider than the screen. */
function Reasons({ talk: { ticker, opinions }, names }: { talk: StockTalk; names: Names }): JSX.Element {
  const t = useMessages().voices;
  return (
    <div className="sticky start-0 w-[100cqw] px-2 pt-1 pb-6 md:px-4">
      <ul className="grid gap-x-12 gap-y-4 md:grid-cols-2">
        {opinions.map(({ personId, mood, text, link }) => (
          <li key={personId} className="max-w-[58ch]">
            <p className="leading-relaxed"><span className={`font-semibold ${MOOD_COLOR[mood]}`}>{t.moods[mood]}.</span> <Said text={text} /></p>
            <p className="mt-0.5"><Credit link={link} names={names} /></p>
          </li>
        ))}
      </ul>
      <Link href={stockPath(ticker)} className="mt-4 inline-block text-sm text-muted underline underline-offset-4 hover:text-text">{t.toStock(ticker)}</Link>
    </div>
  );
}

/**
 * Who thinks what: a row for the whole market and one for each stock, with a column for each investor. A row opens to
 * the reasons. Someone whose recent videos say nothing has no column. With many investors the table scrolls sideways.
 */
export function StockTable({ page, names }: { page: VoicesPage; names: Names }): JSX.Element {
  const lang = useLang();
  const messages = useMessages();
  const t = messages.voices;
  const { stocks, picture } = page;
  const [open, setOpen] = useState<string | null>(stocks[0]?.ticker ?? null);
  const [all, setAll] = useState(false);
  const speaks = ({ id }: VoicePerson) => (picture?.people[id]?.mood ?? 'none') !== 'none' || stocks.some(({ opinions }) => opinions.some(({ personId }) => personId === id));
  const people = page.people.filter(speaks);
  // It stays in place over the other columns, so it has a background of its own, which follows that of the row.
  const first = 'sticky start-0 bg-bg px-2 text-start group-hover:bg-panel md:px-4';

  return (
    <>
      <p className="mt-1 text-sm text-muted">{t.tableHint}</p>
      <div className="@container relative mt-5 overflow-x-auto">
        <table
          className="w-full table-fixed border-collapse [--col:3.25rem] [--first:5.5rem] md:[--col:7rem] md:[--first:12rem]"
          style={{ minWidth: `calc(var(--first) + ${people.length} * var(--col))` }}
        >
          <thead>
            <tr className="align-bottom text-xs text-muted md:text-[13px]">
              <td className="sticky start-0 w-(--first) bg-bg" />
              {people.map(({ id, name }) => (
                <th key={id} scope="col" title={name[lang]} className="px-1 pb-3 text-center font-medium md:text-start">
                  <span className="hidden md:block"><bdi>{name[lang]}</bdi></span>
                  {/* A narrow column has room for the first name. */}
                  <bdi aria-hidden="true" className="block truncate md:hidden">{name[lang].split(' ')[0]}</bdi>
                  <span className="sr-only md:hidden">{name[lang]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {picture && (
              <tr className="border-y border-line bg-panel">
                <th scope="row" className="sticky start-0 bg-panel px-2 py-3.5 text-start text-[15px] leading-tight font-medium md:px-4">{t.wholeMarket}</th>
                {people.map(({ id }) => <MoodCell key={id} mood={picture.people[id]?.mood} />)}
              </tr>
            )}
            {(all ? stocks : stocks.slice(0, STOCKS_SHOWN)).map((talk) => {
              const { ticker, name, opinions } = talk;
              const isOpen = open === ticker;
              return (
                <Fragment key={ticker}>
                  {/* The button is for the keyboard and for screen readers. Its press arrives here like one on the rest of the row. */}
                  <tr onClick={() => setOpen(isOpen ? null : ticker)} className={`group cursor-pointer hover:bg-panel ${isOpen ? '' : 'border-b border-line'}`}>
                    <th scope="row" className={`${first} font-normal`}>
                      <button type="button" aria-expanded={isOpen} className="block w-full cursor-pointer py-2.5 text-start">
                        <Ltr className="block text-[17px] leading-tight font-medium md:text-[19px] rtl:text-right">{ticker}</Ltr>
                        {name !== ticker && <Ltr className="mt-0.5 block truncate text-[13px] text-muted rtl:text-right">{name}</Ltr>}
                      </button>
                    </th>
                    {people.map(({ id }) => {
                      const opinion = opinions.find(({ personId }) => personId === id);
                      return <MoodCell key={id} mood={opinion?.mood} link={opinion?.link} />;
                    })}
                  </tr>
                  {isOpen && <tr className="border-b border-line"><td colSpan={people.length + 1}><Reasons talk={talk} names={names} /></td></tr>}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {stocks.length > STOCKS_SHOWN && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 cursor-pointer py-2 text-sm text-muted hover:text-text">
          {all ? messages.showFewer : messages.showMore(stocks.length - STOCKS_SHOWN)}
        </button>
      )}
    </>
  );
}
