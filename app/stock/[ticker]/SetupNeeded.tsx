'use client';

import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';

export function SetupNeeded(): JSX.Element {
  const t = useMessages();
  return (
    <main className="mx-auto max-w-[1360px] space-y-4 px-4 py-8 sm:px-8">
      <h1 className="font-serif text-4xl font-medium">{t.setupNeeded}</h1>
      <p className="text-muted">{t.setupNeededBody}</p>
      <pre dir="ltr" className="overflow-x-auto rounded-sm border border-panel-border bg-panel p-4 text-sm">SEC_CONTACT=Your Name you@example.com</pre>
    </main>
  );
}
