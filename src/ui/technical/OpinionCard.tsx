'use client';

import { useState, type JSX } from 'react';
import type { Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import type { Opinion } from '@/src/technical/types';
import { ASK_BUTTON, askForReading, Prose, writtenAt } from '@/src/ui/ai/reading';

/** What an AI says would change the picture. The picture itself is told once, over the chart, by fixed rules. It is asked only when the owner presses the button. */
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
          <Prose className="mt-4 max-w-[65ch] text-lg leading-relaxed">{opinion.watchFor}</Prose>
          <p className="mt-3 text-sm text-muted">{t.writtenBy(opinion.model, writtenAt(opinion.createdAt, lang))}</p>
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
