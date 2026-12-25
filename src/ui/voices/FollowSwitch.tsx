'use client';

import { useState, type JSX } from 'react';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import type { Added, AddProblem, VoicePerson, VoicesPage } from '@/src/voices/types';

/** Turns the following of one person on and off. A channel with very many videos is first shown with its cost. */
export function FollowSwitch({ person: { id, name, following }, onChange }: { person: VoicePerson; onChange: (page: VoicesPage) => void }): JSX.Element {
  const lang = useLang();
  const t = useMessages().voices;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AddProblem | null>(null);
  const [added, setAdded] = useState<Added | null>(null);

  async function turn(on: boolean, sure = false) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    setAdded(null);
    try {
      const response = await fetch('/api/voices/people', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, following: on, ...(sure && { sure }) }),
      });
      if (!response.ok && response.status !== 422) throw new Error(`Following failed with status ${response.status}`);
      const answer = await response.json() as Added | AddProblem;
      if ('error' in answer) setProblem(answer);
      else {
        if (on) setAdded(answer);
        onChange(answer.page);
      }
    } catch {
      setProblem({ error: 'unavailable' });
    }
    setBusy(false);
  }

  return (
    <>
      {/* It stands on the line of the name, which is a button of its own and cannot hold another one. */}
      <button
        type="button" role="switch" aria-checked={following} aria-label={t.follow(name[lang])} disabled={busy} onClick={() => { void turn(!following); }}
        className="group absolute end-0 top-1.5 z-10 flex min-h-11 cursor-pointer items-center gap-x-3 text-sm text-muted hover:text-text disabled:cursor-default"
      >
        <span aria-hidden="true">{busy ? t.add.busy : following ? t.following : t.notFollowing}</span>
        <span aria-hidden="true" className={`flex h-[22px] w-10 items-center rounded-full border p-[3px] transition-colors motion-reduce:transition-none ${following ? 'border-soft bg-soft' : 'border-rule group-hover:border-muted'} ${busy ? 'opacity-50' : ''}`}>
          <span className={`size-3.5 rounded-full transition-[margin] motion-reduce:transition-none ${following ? 'ms-[18px] bg-bg' : 'ms-0 bg-muted'}`} />
        </span>
      </button>
      {(problem || added) && (
        <div role={problem ? 'alert' : 'status'} className="order-last pb-4 text-sm">
          {problem && <p className="text-warn">{t.add.problems[problem.error](problem.name ?? '', problem.videosAMonth ?? 0)}</p>}
          {problem?.error === 'many_videos' && (
            <button type="button" onClick={() => { void turn(true, true); }} className="min-h-10 cursor-pointer font-medium underline decoration-rule underline-offset-4 hover:decoration-text">{t.followAnyway}</button>
          )}
          {added && <p>{t.add.personAdded(added.name, added.waiting, added.videosAMonth ?? null)}</p>}
        </div>
      )}
    </>
  );
}
