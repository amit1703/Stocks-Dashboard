'use client';

import { useId, useState, type JSX } from 'react';
import type { Explanation } from '@/src/explain';
import { withTerms } from './withTerms';

function Part(props: { heading: string; body: string }): JSX.Element {
  return (
    <div>
      <h4 className="text-xs font-medium text-muted">{props.heading}</h4>
      <p className="mt-0.5 leading-relaxed">{withTerms(props.body)}</p>
    </div>
  );
}

export function ExplanationBlock({ explanation }: { explanation: Explanation }): JSX.Element {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const { what, thisPeriod, periodHeading = 'This quarter', learnMore, typeNote } = explanation;

  return (
    <div className="space-y-3 text-sm">
      <Part heading="What it shows" body={what} />
      {thisPeriod !== null && <Part heading={periodHeading} body={thisPeriod} />}
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? detailsId : undefined}
        onClick={() => setOpen(!open)}
        className="py-1 text-accent hover:underline"
      >
        Learn more
      </button>
      {open && (
        <div id={detailsId} className="space-y-3 border-t border-panel-border pt-3">
          {learnMore.map((l) => <Part key={l.heading} heading={l.heading} body={l.body} />)}
          {typeNote !== null && <Part heading="For this kind of company" body={typeNote} />}
        </div>
      )}
    </div>
  );
}
