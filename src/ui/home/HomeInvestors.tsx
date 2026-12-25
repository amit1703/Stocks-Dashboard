'use client';

import { useEffect, useState, type JSX } from 'react';
import { LIMIT_REACHED } from '@/src/ai/spending';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { AiNote } from '@/src/ui/ai/AiNote';
import { Credit, MOOD_COLOR, Said, type Names } from '@/src/ui/voices/parts';
import { fetchStoredVoices } from '@/src/ui/voices/useVoices';
import type { Picture, Point, VoicesPage } from '@/src/voices/types';
import { LABEL } from '@/src/ui/shell/type';
import { HomePart, PartLoading, PartNote } from './HomePart';

interface Line extends Point { kind: 'agree' | 'disagree' | null }

/** Where they agree and where they differ. Without either, what the first two of them expect. */
export function mainPoints({ agree, disagree, people }: Picture): Line[] {
  const together: Line[] = [...agree.slice(0, 1).map((p) => ({ ...p, kind: 'agree' as const })), ...disagree.slice(0, 1).map((p) => ({ ...p, kind: 'disagree' as const }))];
  if (together.length > 0) return together;
  return Object.values(people).flatMap(({ macro, companies }) => [...macro, ...companies].slice(0, 1)).slice(0, 2).map((p) => ({ ...p, kind: null }));
}

/** What is stored about the videos. New ones are found by the timer of the server and by the Investors screen. */
export function HomeInvestors({ className }: { className?: string }): JSX.Element {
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
    <HomePart id="investors" title={home.investors} more={{ name: home.investorsMore, href: '/investors' }} className={className}>
      {failed && <PartNote alert>{t.failed}</PartNote>}
      {!failed && !page && <PartLoading rows={2}>{loading}</PartLoading>}
      {!failed && page && !picture && <PartNote>{t.empty}</PartNote>}
      {page?.note?.includes(LIMIT_REACHED) && <p role="status" className="pb-4 text-sm text-warn"><AiNote note={LIMIT_REACHED} /></p>}
      {page && picture && (
        <>
          <div className="flex flex-wrap gap-x-16 gap-y-8 border-t border-line pt-5">
            {/* Who expects what, then where they agree and where they differ, side by side on a wide screen. */}
            <ul aria-label={t.onMarket} className="flex min-w-0 flex-[1_1_13.75rem] flex-col gap-y-2.5">
              {page.people.filter(({ id }) => picture.people[id]).map(({ id, name }) => (
                <li key={id} className="flex justify-between gap-x-4">
                  <span>{name[lang]}</span>
                  <span className={`font-semibold ${MOOD_COLOR[picture.people[id].mood]}`}>{t.moods[picture.people[id].mood]}</span>
                </li>
              ))}
            </ul>
            {mainPoints(picture).map(({ kind, text, links }) => (
              <div key={text.en} className="min-w-0 flex-[1.6_1_20rem]">
                {kind && <h3 className={`${LABEL} mb-2`}>{home[kind]}</h3>}
                <p className="text-lg leading-[1.55]"><Said text={text} /></p>
                <p className="mt-2.5 flex flex-wrap gap-x-4">{links.map((link) => <Credit key={link.url} link={link} names={names} />)}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-[13px] text-faint">{home.byAi}</p>
        </>
      )}
    </HomePart>
  );
}
