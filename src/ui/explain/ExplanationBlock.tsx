'use client';

import type { JSX } from 'react';
import type { Explanation } from '@/src/explain';
import { useLang, useMessages } from '@/src/i18n/LanguageProvider';
import { withTerms } from './withTerms';

export function ExplanationPart(props: { heading: string; body: string }): JSX.Element {
  const lang = useLang();
  return (
    <div>
      <h4 className="text-sm font-medium text-muted">{props.heading}</h4>
      <p className="mt-1 max-w-[65ch] leading-relaxed">{withTerms(props.body, lang)}</p>
    </div>
  );
}

/** The short explanation beside a chart. The full one opens on its own screen. */
export function ExplanationBlock({ explanation, title, onLearnMore }: {
  explanation: Explanation; title: string; onLearnMore: () => void;
}): JSX.Element {
  const t = useMessages();
  const { what, thisPeriod, periodHeading } = explanation;
  return (
    <div className="space-y-4">
      <ExplanationPart heading={t.whatItShows} body={what} />
      {thisPeriod !== null && <ExplanationPart heading={periodHeading} body={thisPeriod} />}
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={t.learnMoreAbout(title)}
        onClick={onLearnMore}
        className="cursor-pointer rounded-sm border border-panel-border px-4 py-2 text-sm font-medium hover:border-text"
      >
        {t.learnMore}
      </button>
    </div>
  );
}
