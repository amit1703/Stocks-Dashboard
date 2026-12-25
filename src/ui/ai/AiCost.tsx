'use client';

import { useEffect, useState, type FormEvent, type JSX } from 'react';
import { HIGHEST_LIMIT, SHEKELS_PER_DOLLAR, type SpendingPage } from '@/src/ai/spending';
import { formatDate } from '@/src/i18n/labels';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { LoadingRows } from '@/src/ui/shell/LoadingRows';
import { LABEL, TITLE } from '@/src/ui/shell/type';

async function send(init?: RequestInit): Promise<SpendingPage> {
  const response = await fetch('/api/ai-cost', init);
  if (!response.ok) throw new Error(`Request for the AI cost failed with status ${response.status}`);
  return response.json();
}

function LimitForm({ limit, onChange }: { limit: number; onChange: (page: SpendingPage) => void }): JSX.Element {
  const t = useMessages().aiCost;
  const [text, setText] = useState(String(limit));
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const value = Number(text);
  const isValid = text.trim() !== '' && value >= 0 && value <= HIGHEST_LIMIT;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!isValid) return;
    setState('saving');
    try {
      onChange(await send({ method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ limit: value }) }));
      setState('saved');
    } catch {
      setState('failed');
    }
  }

  return (
    <form onSubmit={save} className="mt-10">
      <label htmlFor="ai-limit" className="font-medium">{t.limit}</label>
      <p id="ai-limit-hint" className="mt-1 max-w-[60ch] text-sm text-muted">{t.limitHint}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          id="ai-limit" aria-describedby="ai-limit-hint" type="number" inputMode="decimal" min={0} max={HIGHEST_LIMIT} step="any" dir="ltr"
          value={text} onChange={(event) => { setText(event.target.value); setState('idle'); }}
          className="min-h-11 w-28 rounded-[10px] border border-line bg-panel px-3.5 text-base"
        />
        <button type="submit" disabled={!isValid || state === 'saving'} className="min-h-11 cursor-pointer rounded-[10px] border border-line px-5 text-sm font-medium hover:border-faint disabled:cursor-default disabled:opacity-50">{t.save}</button>
        <span role="status" className="text-sm text-muted">{state === 'saved' && t.saved}</span>
      </div>
      {state === 'failed' && <p role="alert" className="mt-3 text-sm text-warn">{t.notSaved}</p>}
    </form>
  );
}

/** What the AI cost this month, out of the limit that the reader sets, and on what. */
export function AiCost(): JSX.Element {
  const lang = useLang();
  const { loading, aiCost: t } = useMessages();
  const [page, setPage] = useState<SpendingPage | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    send().then((next) => { if (current) setPage(next); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, []);

  return (
    <div className="max-w-[44rem]">
      <h1 className={LABEL}>{t.title}</h1>
      {failed && <p role="alert" className="mt-6 text-warn">{t.failed}</p>}
      {!page && !failed && <><p className="sr-only">{loading}</p><LoadingRows rows={3} className="mt-6" /></>}
      {page && (
        <>
          <p className={`mt-1.5 ${TITLE} lg:text-[48px]`}>{t.spent(page.spent, page.limit)}</p>
          <p className="mt-2 text-muted">{t.thisMonth}</p>
          <div aria-hidden="true" className="mt-6 h-1 overflow-hidden rounded-full bg-line">
            <div className={`h-full rounded-full ${page.reached ? 'bg-warn' : 'bg-soft'}`} style={{ width: `${page.limit > 0 ? Math.min(100, (page.spent / page.limit) * 100) : 100}%` }} />
          </div>
          {page.reached && <p role="alert" className="mt-5 max-w-[60ch] text-warn">{t.reached(page.spent < page.limit)}</p>}
          <LimitForm limit={page.limit} onChange={setPage} />
          {page.parts.length > 0 && (
            <section aria-labelledby="ai-parts" className="mt-12">
              <h2 id="ai-parts" className={`pb-3 ${LABEL}`}>{t.onWhat}</h2>
              <ul className="divide-y divide-line border-y border-line">
                {page.parts.map(({ part, spent }) => (
                  <li key={part} className="flex justify-between gap-x-6 py-3"><span>{t.parts[part]}</span><span className="text-muted">{t.amount(spent)}</span></li>
                ))}
              </ul>
            </section>
          )}
          <div className="mt-8 max-w-[65ch] space-y-1.5 text-[13px] text-faint">
            <p>{t.estimate(SHEKELS_PER_DOLLAR)}</p>
            {page.since && <p>{t.since(formatDate(page.since, lang))}</p>}
            {page.unpriced && <p>{t.unpriced(page.unpriced)}</p>}
          </div>
        </>
      )}
    </div>
  );
}
