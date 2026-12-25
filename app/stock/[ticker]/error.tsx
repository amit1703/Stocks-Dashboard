'use client';

import { useRouter } from 'next/navigation';
import { startTransition } from 'react';
import { useMessages } from '@/src/i18n/LanguageProvider';

export default function StockError({ reset }: { error: Error; reset: () => void }) {
  const t = useMessages();
  const router = useRouter();
  // reset() alone would show the same failed result; refresh() asks the server again.
  const retry = () => startTransition(() => {
    router.refresh();
    reset();
  });
  return (
    <main className="mx-auto max-w-[1296px] space-y-4 px-5 py-8 sm:px-8 xl:px-12">
      <h1 className="text-4xl font-semibold tracking-tight">{t.pageFailed}</h1>
      <p className="text-muted">{t.pageFailedBody}</p>
      <button
        type="button"
        onClick={retry}
        className="cursor-pointer rounded-[10px] border border-line px-4 py-2 text-sm font-medium hover:border-faint"
      >
        {t.tryAgain}
      </button>
    </main>
  );
}
