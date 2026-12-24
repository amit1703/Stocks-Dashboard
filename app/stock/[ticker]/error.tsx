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
    <main className="mx-auto max-w-[1280px] space-y-4 p-4">
      <h1 className="text-2xl font-semibold">This page could not be loaded</h1>
      <p className="text-muted">The company data is not available right now. Try again in a moment.</p>
      <button
        type="button"
        onClick={retry}
        className="cursor-pointer rounded-lg border border-panel-border bg-panel px-4 py-2 text-sm font-medium hover:border-accent"
      >
        Try again
      </button>
    </main>
  );
}
