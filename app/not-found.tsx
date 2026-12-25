'use client';

import Link from 'next/link';
import { useMessages } from '@/src/i18n/LanguageProvider';

/** For every address that leads nowhere. A stock that does not exist has a page of its own. */
export default function NotFound() {
  const t = useMessages();
  return (
    <main className="mx-auto max-w-[1296px] space-y-4 px-5 pt-8 pb-24 sm:px-8 sm:pt-12 xl:px-12">
      <h1 className="text-4xl font-semibold tracking-tight">{t.pageNotFound}</h1>
      <p className="text-muted">{t.pageNotFoundBody}</p>
      <Link href="/" className="inline-block rounded-[10px] border border-line px-4 py-2.5 font-medium hover:border-faint">{t.toHome}</Link>
    </main>
  );
}
