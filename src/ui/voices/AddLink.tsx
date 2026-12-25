'use client';

import { useEffect, useRef, useState, type FormEvent, type JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';
import type { Added, AddProblem, VoicesPage } from '@/src/voices/types';

export type AddKind = 'person' | 'video';
type Extra = { sure?: true; follow?: true };

export async function sendLink(kind: AddKind, link: string, extra: Extra): Promise<Added | AddProblem> {
  const response = await fetch(kind === 'person' ? '/api/voices/people' : '/api/voices/videos', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link, ...extra }),
  });
  if (!response.ok && response.status !== 422) throw new Error(`Adding a link failed with status ${response.status}`);
  return response.json();
}

/** A field for a pasted link: to a channel that will be followed, or to one video of someone in the list. */
export function AddLink({ kind, onAdded, onClose }: { kind: AddKind; onAdded: (page: VoicesPage) => void; onClose: () => void }): JSX.Element {
  const t = useMessages().voices.add;
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AddProblem | null>(null);
  const [added, setAdded] = useState<Added | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);

  async function add(extra: Extra = {}) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    setAdded(null);
    try {
      const answer = await sendLink(kind, link, extra);
      if ('error' in answer) setProblem(answer);
      else {
        setAdded(answer);
        setLink('');
        onAdded(answer.page);
      }
    } catch {
      setProblem({ error: 'unavailable' });
    }
    setBusy(false);
  }
  const submit = (event: FormEvent) => { event.preventDefault(); void add(); };
  // Two problems are questions: the same link can be sent again with the answer.
  const answers: Partial<Record<AddProblem['error'], Extra>> = { many_videos: { sure: true }, unknown_channel: { follow: true } };
  const yes = problem && answers[problem.error];

  return (
    <div className="mt-4 mb-10 max-w-[44rem] border-y border-line py-5">
      <form onSubmit={submit}>
        <label htmlFor="voices-link" className="font-medium">{t.label[kind]}</label>
        <p id="voices-link-hint" className="mt-1 text-sm text-muted">{t.hint[kind]}</p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-3">
          <input
            ref={input} id="voices-link" aria-describedby="voices-link-hint" type="text" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} dir="ltr"
            value={link} placeholder={t.example[kind]} onChange={(event) => { setLink(event.target.value); setProblem(null); }}
            className="min-h-11 min-w-0 flex-[1_1_16rem] rounded-[10px] border border-line bg-panel px-3.5 text-base placeholder:text-faint"
          />
          <button type="submit" disabled={busy || !link.trim()} className="min-h-11 cursor-pointer rounded-[10px] border border-text bg-text px-5 text-sm font-medium text-bg hover:opacity-90 disabled:cursor-default disabled:opacity-50">
            {busy ? t.busy : t.submit}
          </button>
          <button type="button" onClick={onClose} className="min-h-11 cursor-pointer text-sm text-muted hover:text-text">{t.close}</button>
        </div>
      </form>
      {problem && (
        <div role="alert" className="mt-4">
          <p className="text-warn">{t.problems[problem.error](problem.name ?? '', problem.videosAMonth ?? 0)}</p>
          {yes && (
            <button type="button" disabled={busy} onClick={() => { void add(yes); }} className="mt-1 min-h-10 cursor-pointer font-medium underline decoration-rule underline-offset-4 hover:decoration-text">
              {problem.error === 'many_videos' ? t.sure : t.follow(problem.name ?? '')}
            </button>
          )}
        </div>
      )}
      {added && <p role="status" className="mt-4">{kind === 'person' ? t.personAdded(added.name, added.waiting, added.videosAMonth ?? null) : t.videoAdded(added.name, added.waiting > 0)}</p>}
    </div>
  );
}
