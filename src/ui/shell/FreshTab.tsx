'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

const refreshTab = () => window.location.reload();

/**
 * Refreshes a tab that was left open while `npm run dev` was stopped and started again, for example to get a new
 * version. Without it, such a tab loads the new screens and keeps the old stylesheet, and their parts lose their places.
 * It asks when the tab is returned to and when another screen is opened. started: the run of the site that sent this page.
 */
export function FreshTab({ started, refresh = refreshTab }: { started: number; refresh?: () => void }): null {
  const path = usePathname();
  useEffect(() => {
    let left = false;
    const check = async () => {
      if (document.visibilityState === 'hidden') return;
      // The site can be stopped at this moment. Then there is nothing to refresh from, and the next check asks again.
      const now: unknown = await fetch('/api/started').then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (!left && typeof now === 'number' && now !== started) refresh();
    };
    void check();
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      left = true;
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [path, started, refresh]);
  return null;
}
