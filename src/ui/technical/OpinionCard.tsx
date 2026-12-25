'use client';

import { useState, type JSX } from 'react';
import type { Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import type { Opinion, Stance } from '@/src/technical/types';
import { ASK_BUTTON, askForReading, LEAD_TEXT, Prose, writtenAt } from '@/src/ui/ai/reading';

const FIELDS = ['trend', 'momentum', 'volume', 'levels', 'watchFor'] as const;
const STANCE_COLOR: Record<Stance, string> = { bullish: 'text-pos', neutral: 'text-warn', bearish: 'text-neg' };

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
    const answer = await askForReading<Opinion>(`/api/technical/${encodeURIComponent(ticker)}/opinion`, lang);
    if ('reading' in answer) setOpinion(answer.reading);
    else setError('message' in answer ? translateNote(answer.message, lang) : answer.problem === 'no_gemini_key' ? t.noKey : t.failed);
    setAsking(false);
  }

  return (
    <section aria-labelledby="ai-opinion" aria-busy={asking}>
      <h2 id="ai-opinion" className="text-sm font-medium tracking-wide text-muted uppercase">{t.title}</h2>
      {opinion ? (
        <>
          <p className={`mt-6 text-lg font-semibold ${STANCE_COLOR[opinion.stance]}`}>{t.stances[opinion.stance]}</p>
          <Prose className={`mt-1 ${LEAD_TEXT}`}>{opinion.summary}</Prose>
          <dl className="mt-8 grid gap-x-16 gap-y-7 md:grid-cols-2">
            {FIELDS.map((id) => (
              <div key={id}>
                <dt className="text-lg font-medium">{t.fields[id]}</dt>
                <dd className="mt-1 max-w-[65ch] text-muted"><Prose>{opinion[id]}</Prose></dd>
              </div>
            ))}
          </dl>
          <p className="mt-8 text-sm text-muted">{t.writtenBy(opinion.model, writtenAt(opinion.createdAt, lang))}</p>
        </>
      ) : <p className="mt-4 max-w-[60ch] text-muted">{t.intro}</p>}
      {error && <p role="alert" className="mt-4 text-sm whitespace-pre-line text-warn">{error}</p>}
      <button
        type="button" onClick={ask} disabled={asking}
        className={ASK_BUTTON}
      >
        {asking ? t.asking : opinion ? t.askAgain : t.ask}
      </button>
    </section>
  );
}
