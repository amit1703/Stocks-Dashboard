'use client';

import type { JSX } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';

export function SetupNeeded(): JSX.Element {
  const t = useMessages();
  return (
    <main className="mx-auto max-w-[1760px] space-y-4 px-5 py-8 sm:px-8 xl:px-12">
      <h1 className="text-4xl font-semibold tracking-tight">{t.setupNeeded}</h1>
      <p className="whitespace-pre-line text-muted">{t.setupNeededBody}</p>
      <pre dir="ltr" className="overflow-x-auto rounded-2xl bg-panel p-5 text-sm">SEC_CONTACT=Your Name you@example.com</pre>
    </main>
  );
}
