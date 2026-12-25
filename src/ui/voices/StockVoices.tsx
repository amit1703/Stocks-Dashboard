'use client';

import Link from 'next/link';
import type { JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { LABEL } from '@/src/ui/shell/type';
import type { PersonOnStock } from '@/src/voices/types';
import { Credit, MOOD_COLOR, Said } from './parts';

/** What the investors one follows think of one stock, in short. The rest is on the Investors screen. */
export function StockVoices({ people }: { people: PersonOnStock[] }): JSX.Element {
  const lang = useLang();
  const t = useMessages().voices;
  const names = Object.fromEntries(people.map(({ person, name }) => [person, name]));
  return (
    <section aria-labelledby="stock-voices-title">
      <h2 id="stock-voices-title" className={LABEL}>{t.onStock.title}</h2>
      {people.length === 0 && <p className="mt-4 text-muted">{t.onStock.none}</p>}
      {people.length > 0 && <ul className="mt-4 space-y-8">
        {people.map(({ person, name, latest, earlier }) => (
          <li key={person} className="max-w-[65ch]">
            <h3 className="flex flex-wrap items-baseline gap-x-3 text-lg font-medium">
              {name[lang]} {latest && <span className={`text-base ${MOOD_COLOR[latest.mood]}`}>{t.moods[latest.mood]}</span>}
            </h3>
            {latest ? (
              <>
                <p className="mt-1 leading-relaxed"><Said text={latest.text} /></p>
                <p className="mt-1"><Credit link={latest.link} names={names} /></p>
              </>
            ) : <p className="mt-1 text-muted">{t.onStock.notNow}</p>}
            {earlier.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer text-sm text-muted hover:text-text">{t.onStock.earlier(earlier.length)}</summary>
                <ul className="mt-3 space-y-4">
                  {earlier.map(({ mood, text, link }) => (
                    <li key={link.url}>
                      <p className="leading-relaxed"><span className={`font-medium ${MOOD_COLOR[mood]}`}>{t.moods[mood]}.</span> <Said text={text} /></p>
                      <p className="mt-1"><Credit link={link} names={names} /></p>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ul>}
      <p className="mt-5 text-sm text-muted">
        {people.length > 0 && `${t.onStock.madeBy} `}
        <Link href="/investors" className="underline underline-offset-4 hover:text-text">{t.onStock.more}</Link>
      </p>
    </section>
  );
}
