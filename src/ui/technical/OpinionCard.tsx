'use client';

import { useState, type JSX } from 'react';
import { isolateLatin } from '@/src/i18n/bidi';
import type { Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import type { Opinion, Stance } from '@/src/technical/types';

const FIELDS = ['trend', 'momentum', 'volume', 'levels', 'watchFor'] as const;
const STANCE_COLOR: Record<Stance, string> = { bullish: 'text-pos', neutral: 'text-warn', bearish: 'text-neg' };
const TIME: Record<Lang, Intl.DateTimeFormat> = {
  en: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
  he: new Intl.DateTimeFormat('he-IL', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
};

type Answer = { opinion: Opinion } | { problem: 'no_gemini_key' | 'failed' } | { message: string };

async function askForOpinion(ticker: string, lang: Lang): Promise<Answer> {
  try {
    const response = await fetch(`/api/technical/${encodeURIComponent(ticker)}/opinion`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang }),
    });
    const body = await response.json();
    if (response.ok) return { opinion: body };
    if (body.error === 'no_gemini_key') return { problem: 'no_gemini_key' };
    return typeof body.message === 'string' ? { message: body.message } : { problem: 'failed' };
  } catch {
    return { problem: 'failed' };
  }
}

/** Text of the model. Its direction follows its own language, since the sample is in English on a Hebrew page too. */
function Prose({ children, className }: { children: string; className?: string }): JSX.Element {
  // Not dir="auto": that goes by the first letter, and a Hebrew sentence can start with CCI.
  const hebrew = /[א-ת]/.test(children);
  return <p dir={hebrew ? 'rtl' : 'ltr'} className={className}>{hebrew ? isolateLatin(children) : children}</p>;
}

/** What an AI reads in the figures of the page. It is asked only when the owner presses the button. */
export function OpinionCard({ ticker }: { ticker: string }): JSX.Element {
  const lang = useLang();
  // A new stock or language starts over, so a reading never stays under a page it was not written for.
  return <Reading key={`${ticker}:${lang}`} ticker={ticker} lang={lang} />;
}

function Reading({ ticker, lang }: { ticker: string; lang: Lang }): JSX.Element {
  const t = useMessages().technical.opinion;
  const [asking, setAsking] = useState(false);
  const [opinion, setOpinion] = useState<Opinion | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask() {
    setAsking(true);
    setError(null);
    const answer = await askForOpinion(ticker, lang);
    if ('opinion' in answer) setOpinion(answer.opinion);
    else setError('message' in answer ? translateNote(answer.message, lang) : answer.problem === 'no_gemini_key' ? t.noKey : t.failed);
    setAsking(false);
  }

  return (
    <section aria-labelledby="ai-opinion" aria-busy={asking}>
      <h2 id="ai-opinion" className="text-sm font-medium tracking-wide text-muted uppercase">{t.title}</h2>
      {opinion ? (
        <>
          <p className={`mt-6 text-lg font-semibold ${STANCE_COLOR[opinion.stance]}`}>{t.stances[opinion.stance]}</p>
          <Prose className="mt-1 max-w-[52rem] text-2xl leading-snug font-medium tracking-tight sm:text-[2rem] sm:leading-[1.3]">{opinion.summary}</Prose>
          <dl className="mt-8 grid gap-x-16 gap-y-7 md:grid-cols-2">
            {FIELDS.map((id) => (
              <div key={id}>
                <dt className="text-lg font-medium">{t.fields[id]}</dt>
                <dd className="mt-1 max-w-[65ch] text-muted"><Prose>{opinion[id]}</Prose></dd>
              </div>
            ))}
          </dl>
          <p className="mt-8 text-sm text-muted">{t.writtenBy(opinion.model, TIME[lang].format(new Date(opinion.createdAt)))}</p>
        </>
      ) : <p className="mt-4 max-w-[60ch] text-muted">{t.intro}</p>}
      {error && <p role="alert" className="mt-4 text-sm whitespace-pre-line text-warn">{error}</p>}
      <button
        type="button" onClick={ask} disabled={asking}
        className="mt-5 cursor-pointer rounded-full bg-panel px-5 py-2 text-sm font-medium hover:bg-panel-border disabled:cursor-default disabled:opacity-50"
      >
        {asking ? t.asking : opinion ? t.askAgain : t.ask}
      </button>
    </section>
  );
}
