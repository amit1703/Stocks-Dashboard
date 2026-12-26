'use client';

import { useEffect, useState, type JSX } from 'react';
import { periodLabel } from '@/src/i18n/labels';
import type { Lang } from '@/src/i18n/lang';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { REVIEW_SECTIONS, type ReviewAnswer } from '@/src/review/types';
import { AiNote } from '@/src/ui/ai/AiNote';
import { ASK_BUTTON, askForReading, LEAD_TEXT, Prose, writtenAt } from '@/src/ui/ai/reading';
import { LABEL } from '@/src/ui/shell/type';
import { LatestReport, MoreDetails } from './ReportDetails';

const urlOf = (ticker: string) => `/api/company/${encodeURIComponent(ticker)}/review`;

async function fetchStored(ticker: string, lang: Lang): Promise<ReviewAnswer | null> {
  const response = await fetch(`${urlOf(ticker)}?lang=${lang}`);
  return response.ok ? response.json() : null;
}

/** What an AI says about the latest results. It explains the checks at the top, has no rating of its own, and adds what the company said about the results. It is asked only when the owner presses the button, and once for each report. */
export function ReviewCard({ ticker }: { ticker: string }): JSX.Element {
  const lang = useLang();
  return <Reading key={`${ticker}:${lang}`} ticker={ticker} lang={lang} />;
}

function Reading({ ticker, lang }: { ticker: string; lang: Lang }): JSX.Element {
  const t = useMessages();
  const [asking, setAsking] = useState(false);
  const [review, setReview] = useState<ReviewAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    fetchStored(ticker, lang).then((stored) => { if (current && stored) setReview((shown) => shown ?? stored); }, () => {});
    return () => { current = false; };
  }, [ticker, lang]);

  async function ask() {
    setAsking(true);
    setError(null);
    const answer = await askForReading<ReviewAnswer>(urlOf(ticker), lang);
    if ('reading' in answer) setReview(answer.reading);
    else setError('message' in answer ? answer.message : answer.problem === 'no_gemini_key' ? t.review.noKey : t.review.failed);
    setAsking(false);
  }

  return (
    <section aria-labelledby="ai-review-title" aria-busy={asking}>
      <h2 id="ai-review-title" className={LABEL}>{t.review.title}</h2>
      {review ? (
        <>
          <Prose className={`mt-4 ${LEAD_TEXT}`}>{review.summary}</Prose>
          {review.report && <LatestReport report={review.report} expectations={review.expectations} />}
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
          {review.report ? <MoreDetails report={review.report} /> : (
            // A summary from before the last report, or a report that could not be read.
            <div className="mt-8">
              {(error ?? review.reportProblem) && <p role="alert" className="text-sm whitespace-pre-line text-warn"><AiNote note={(error ?? review.reportProblem)!} /></p>}
              <button type="button" onClick={ask} disabled={asking} className={ASK_BUTTON}>{asking ? t.review.asking : t.review.askReport}</button>
            </div>
          )}
          <p className="mt-8 text-sm text-muted">
            {t.review.writtenBy(review.model, periodLabel(review.period, lang), writtenAt(review.createdAt, lang))}
          </p>
        </>
      ) : (
        <>
          <p className="mt-4 max-w-[60ch] text-muted">{t.review.intro}</p>
          {error && <p role="alert" className="mt-4 text-sm whitespace-pre-line text-warn"><AiNote note={error} /></p>}
          <button type="button" onClick={ask} disabled={asking} className={ASK_BUTTON}>{asking ? t.review.asking : t.review.ask}</button>
        </>
      )}
    </section>
  );
}
