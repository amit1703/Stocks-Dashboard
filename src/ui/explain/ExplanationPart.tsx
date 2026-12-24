'use client';

import type { JSX } from 'react';
import { useLang } from '@/src/i18n/LanguageProvider';
import { withTerms } from './withTerms';

export function ExplanationPart(props: { heading: string; body: string }): JSX.Element {
  const lang = useLang();
  return (
    <div>
      <h3 className="text-sm font-medium text-muted">{props.heading}</h3>
      <p className="mt-1.5 max-w-[65ch] leading-relaxed">{withTerms(props.body, lang)}</p>
    </div>
  );
}
