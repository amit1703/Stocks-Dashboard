'use client';

import { useRouter } from 'next/navigation';
import { startTransition } from 'react';

export default function StockError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  // reset() alone would show the same failed result; refresh() asks the server again.
  const retry = () => startTransition(() => {
    router.refresh();
    reset();
  });
  return (
    <main className="mx-auto max-w-[1360px] space-y-4 px-4 py-8 sm:px-8">
      <h1 className="font-serif text-4xl font-medium">This page could not be loaded</h1>
      <p className="text-muted">The company data is not available right now. Try again in a moment.</p>
      <button
        type="button"
        onClick={retry}
        className="cursor-pointer rounded-sm border border-panel-border px-4 py-2 text-sm font-medium hover:border-accent"
      >
        Try again
      </button>
    </main>
  );
}
