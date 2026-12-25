'use client';

import Link from 'next/link';
import type { JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { PersonOnStock } from '@/src/voices/types';
import { Credit, MOOD_COLOR, Said } from './parts';

/** What the investors one follows think of one stock, in short. The rest is on the Investors screen. */
export function StockVoices({ people }: { people: PersonOnStock[] }): JSX.Element {
  const lang = useLang();
  const t = useMessages().voices;
  const names = Object.fromEntries(people.map(({ person, name }) => [person, name]));
  return (
    <section aria-labelledby="stock-voices-title">
      <h2 id="stock-voices-title" className="text-sm font-medium tracking-wide text-muted uppercase">{t.onStock.title}</h2>
      <ul className="mt-5 grid gap-x-16 gap-y-8 md:grid-cols-2">
        {people.map(({ person, name, opinions: [latest, ...earlier] }) => (
          <li key={person} className="max-w-[65ch]">
            <h3 className="flex flex-wrap items-baseline gap-x-3 text-lg font-medium">
              {name[lang]} <span className={`text-base ${MOOD_COLOR[latest.mood]}`}>{t.moods[latest.mood]}</span>
            </h3>
            <p className="mt-1 leading-relaxed"><Said text={latest.text} /></p>
            <p className="mt-1"><Credit link={latest.link} names={names} /></p>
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
      </ul>
      <p className="mt-6 text-sm text-muted">
        {t.onStock.madeBy}{' '}
        <Link href="/investors" className="underline underline-offset-4 hover:text-text">{t.onStock.more}</Link>
      </p>
    </section>
  );
}
