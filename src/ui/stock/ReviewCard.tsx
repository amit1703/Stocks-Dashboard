'use client';

import { useEffect, useState, type JSX } from 'react';
import { periodLabel } from '@/src/i18n/labels';
import type { Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { translateNote } from '@/src/i18n/notes';
import { REVIEW_SECTIONS, type ResultsState, type Review } from '@/src/review/types';
import { ASK_BUTTON, askForReading, LEAD_TEXT, Prose, writtenAt } from '@/src/ui/ai/reading';

// The colours of the AI reading on the Technical screen.
const STATE_COLOR: Record<ResultsState, string> = { strong: 'text-pos', mixed: 'text-warn', weak: 'text-neg' };

const urlOf = (ticker: string) => `/api/company/${encodeURIComponent(ticker)}/review`;

async function fetchStored(ticker: string, lang: Lang): Promise<Review | null> {
  const response = await fetch(`${urlOf(ticker)}?lang=${lang}`);
  return response.ok ? response.json() : null;
}

/** What an AI says about the latest results. It is asked only when the owner presses the button, and once for each report. */
export function ReviewCard({ ticker }: { ticker: string }): JSX.Element {
  const lang = useLang();
  return <Reading key={`${ticker}:${lang}`} ticker={ticker} lang={lang} />;
}

function Reading({ ticker, lang }: { ticker: string; lang: Lang }): JSX.Element {
  const t = useMessages();
  const [asking, setAsking] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    fetchStored(ticker, lang).then((stored) => { if (current && stored) setReview((shown) => shown ?? stored); }, () => {});
    return () => { current = false; };
  }, [ticker, lang]);

  async function ask() {
    setAsking(true);
    setError(null);
    const answer = await askForReading<Review>(urlOf(ticker), lang);
    if ('reading' in answer) setReview(answer.reading);
    else setError('message' in answer ? translateNote(answer.message, lang) : answer.problem === 'no_gemini_key' ? t.review.noKey : t.review.failed);
    setAsking(false);
  }

  return (
    <section aria-labelledby="ai-review-title" aria-busy={asking}>
      <h2 id="ai-review-title" className="text-sm font-medium tracking-wide text-muted uppercase">{t.review.title}</h2>
      {review ? (
        <>
          {review.state && <p className={`mt-6 text-lg font-semibold ${STATE_COLOR[review.state]}`}>{t.review.states[review.state]}</p>}
          <Prose className={`mt-1 ${LEAD_TEXT}`}>{review.summary}</Prose>
          <dl className="mt-8 grid gap-x-16 gap-y-7 md:grid-cols-2">
            {REVIEW_SECTIONS.map((id) => review.sections[id] && (
              <div key={id}>
                {/* Leads to the charts, where the figures can be checked. */}
                <dt className="text-lg font-medium"><a href={`#${id}`} className="hover:underline">{t.groups[id]}</a></dt>
                <dd className="mt-1 max-w-[65ch] text-muted"><Prose>{review.sections[id]}</Prose></dd>
              </div>
            ))}
            {review.watchFor && (
              <div>
                <dt className="text-lg font-medium">{t.review.watchFor}</dt>
                <dd className="mt-1 max-w-[65ch] text-muted"><Prose>{review.watchFor}</Prose></dd>
              </div>
            )}
          </dl>
          <p className="mt-8 text-sm text-muted">
            {t.review.writtenBy(review.model, periodLabel(review.period, lang), writtenAt(review.createdAt, lang))}
          </p>
        </>
      ) : (
        <>
          <p className="mt-4 max-w-[60ch] text-muted">{t.review.intro}</p>
          {error && <p role="alert" className="mt-4 text-sm whitespace-pre-line text-warn">{error}</p>}
          <button type="button" onClick={ask} disabled={asking} className={ASK_BUTTON}>{asking ? t.review.asking : t.review.ask}</button>
        </>
      )}
    </section>
  );
}
