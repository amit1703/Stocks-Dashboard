'use client';

import type { JSX } from 'react';
import { useLang } from '@/src/i18n/LanguageProvider';
import { withTerms } from './withTerms';

export function ExplanationPart({ heading, body, level: Heading = 'h3' }: { heading: string; body: string; level?: 'h2' | 'h3' }): JSX.Element {
  const lang = useLang();
  return (
    <div>
      <Heading className="text-sm font-medium text-muted">{heading}</Heading>
      <p className="mt-1.5 max-w-[65ch] leading-relaxed">{withTerms(body, lang)}</p>
    </div>
  );
}
