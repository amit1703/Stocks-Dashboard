'use client';

import { useEffect, useState, type JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { Credit, MOOD_COLOR, Said, type Names } from '@/src/ui/voices/parts';
import { fetchStoredVoices } from '@/src/ui/voices/useVoices';
import type { Picture, Point, VoicesPage } from '@/src/voices/types';
import { HomePart } from './HomePart';

interface Line extends Point { kind: 'agree' | 'disagree' | null }

/** Where they agree and where they differ. Without either, what the first two of them expect. */
export function mainPoints({ agree, disagree, people }: Picture): Line[] {
  const together: Line[] = [...agree.slice(0, 1).map((p) => ({ ...p, kind: 'agree' as const })), ...disagree.slice(0, 1).map((p) => ({ ...p, kind: 'disagree' as const }))];
  if (together.length > 0) return together;
  return Object.values(people).flatMap(({ macro, companies }) => [...macro, ...companies].slice(0, 1)).slice(0, 2).map((p) => ({ ...p, kind: null }));
}

/** What is stored about the videos. New ones are found by the timer of the server and by the Investors screen. */
export function HomeInvestors(): JSX.Element {
  const lang = useLang();
  const { loading, voices: t, home } = useMessages();
  const [page, setPage] = useState<VoicesPage | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    fetchStoredVoices().then((stored) => { if (current) setPage(stored); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, []);

  const picture = page?.picture;
  const names: Names = Object.fromEntries(page?.people.map(({ id, name }) => [id, name]) ?? []);
  return (
    <HomePart id="investors" tint="violet" title={home.investors} more={{ name: home.investorsMore, href: '/investors' }}>
      {failed && <p role="alert" className="py-4 text-warn">{t.failed}</p>}
      {!failed && !picture && <p className="py-4 text-muted">{page ? t.empty : loading}</p>}
      {page && picture && (
        <>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2" aria-label={t.onMarket}>
            {page.people.filter(({ id }) => picture.people[id]).map(({ id, name }) => (
              <li key={id}>{name[lang]} <span className={`ms-1 inline-block rounded-full bg-panel px-3 py-0.5 text-sm font-medium ${MOOD_COLOR[picture.people[id].mood]}`}>{t.moods[picture.people[id].mood]}</span></li>
            ))}
          </ul>
          <ul className="mt-5 space-y-5">
            {mainPoints(picture).map(({ kind, text, links }) => (
              <li key={text.en} className="max-w-[62ch]">
                {kind && <p className="text-sm font-medium text-violet">{home[kind]}</p>}
                <p className="text-lg leading-relaxed"><Said text={text} /></p>
                <p className="mt-1 flex flex-wrap gap-x-4">{links.map((link) => <Credit key={link.url} link={link} names={names} />)}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted">{home.byAi}</p>
        </>
      )}
    </HomePart>
  );
}
